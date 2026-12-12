import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { PaymentMode, PaymentStatus, Prisma } from '@prisma/client';
import { recordAuditLog } from '@/lib/audit';
import { decryptCredential, encryptCredential } from '@/lib/credential-crypto';
import {
  convertEtbToTestUsdMinor,
  normalizeToScale,
  parseDecimalToMinor,
  serializeBigInt,
} from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { assertValidTransition } from '@/lib/status-machine';
import { getActivePaymentMode, getPaymentAdapter } from './open-payments/provider';
import { ProviderGrantResponse, SimulationScenario } from './open-payments/types';
import { verifyOrderPayment } from './verification-engine';

export function generateOrderReference(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JPV-${datePart}-${randPart}`;
}

export async function createVendorOrder(params: {
  vendorId: string;
  actorUserId: string;
  actorRole: string;
  title: string;
  description?: string;
  amountDecimal: string;
  displayCurrency?: string;
  expiryMinutes?: number;
  paymentMode?: PaymentMode;
  appBaseUrl?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const vendor = await prisma.vendor.findUnique({
    where: { id: params.vendorId },
    include: {
      wallets: {
        where: { isPrimary: true },
        include: { walletAddress: true },
      },
    },
  });

  if (!vendor) {
    throw new Error('Vendor not found');
  }
  if (vendor.status !== 'APPROVED') {
    throw new Error('Vendor must be APPROVED before creating payment orders');
  }

  const primaryWallet = vendor.wallets[0]?.walletAddress;
  if (!primaryWallet) {
    throw new Error('Vendor has no configured Open Payments wallet address');
  }

  const sysConfig = await prisma.systemConfig.findUnique({
    where: { id: 'default' },
  });
  const mode = params.paymentMode ?? (await getActivePaymentMode());
  const displayCurrency = (params.displayCurrency || 'ETB').toUpperCase();
  const displayScale = 2;
  const displayAmountMinor = parseDecimalToMinor(
    params.amountDecimal,
    displayScale
  );
  if (displayAmountMinor <= 0n) {
    throw new Error('Order amount must be greater than zero');
  }

  // Settlement asset derives strictly from the vendor's discovered Open Payments wallet
  const settlementAssetCode = primaryWallet.assetCode;
  const settlementAssetScale = primaryWallet.assetScale;
  const rateMilli = sysConfig?.etbToUsdRateMilli ?? 8;

  let settlementAmountMinor: bigint;
  if (displayCurrency === settlementAssetCode) {
    settlementAmountMinor = normalizeToScale(
      displayAmountMinor,
      displayScale,
      settlementAssetScale
    );
  } else if (displayCurrency === 'ETB' && settlementAssetCode === 'USD') {
    settlementAmountMinor = normalizeToScale(
      convertEtbToTestUsdMinor(displayAmountMinor, rateMilli),
      2,
      settlementAssetScale
    );
  } else {
    throw new Error(
      `No configured settlement conversion from ${displayCurrency} to ${settlementAssetCode}`
    );
  }

  const expiryMins = params.expiryMinutes ?? sysConfig?.defaultExpiryMins ?? 15;
  const expiresAt = new Date(Date.now() + expiryMins * 60_000);
  const orderReference = generateOrderReference();

  const adapter = getPaymentAdapter(mode);
  const discoveredReceiver = {
    id: primaryWallet.walletAddressUrl,
    paymentPointer: primaryWallet.paymentPointer,
    publicName: primaryWallet.publicName ?? vendor.businessName,
    assetCode: primaryWallet.assetCode,
    assetScale: primaryWallet.assetScale,
    authServer: primaryWallet.authServerUrl,
    resourceServer: primaryWallet.resourceServerUrl,
    providerName: primaryWallet.providerName,
    isSimulated: mode === 'SIMULATION',
  };

  const incoming = await adapter.createIncomingPayment({
    receiverWallet: discoveredReceiver,
    amount: {
      value: settlementAmountMinor.toString(),
      assetCode: settlementAssetCode,
      assetScale: settlementAssetScale,
    },
    expiresAt,
    externalRef: orderReference,
  });

  const token = crypto.randomBytes(18).toString('base64url');
  const baseUrl = (
    params.appBaseUrl ||
    process.env.APP_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
  const paymentUrl = `${baseUrl}/pay/${token}`;
  const qrPayload = paymentUrl;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 320,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  const created = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderReference,
        vendorId: vendor.id,
        title: params.title,
        description: params.description ?? null,
        displayAmountMinor,
        displayCurrency,
        displayScale,
        settlementAmountMinor,
        settlementAssetCode,
        settlementAssetScale,
        status: 'AWAITING_PAYMENT',
        paymentMode: mode,
        expiresAt,
        metadata: {
          etbToUsdRateMilli: rateMilli,
          qrDataUrl,
        },
      },
    });

    const paymentRequest = await tx.paymentRequest.create({
      data: {
        orderId: order.id,
        token,
        qrPayload,
        paymentUrl,
        expiresAt,
      },
    });

    const incomingRecord = await tx.incomingPayment.create({
      data: {
        orderId: order.id,
        vendorId: vendor.id,
        walletAddressId: primaryWallet.id,
        openPaymentsResourceId: incoming.id,
        resourceServerUrl: primaryWallet.resourceServerUrl,
        incomingAmountMinor: settlementAmountMinor,
        receivedAmountMinor: BigInt(incoming.receivedAmount.value || '0'),
        assetCode: settlementAssetCode,
        assetScale: settlementAssetScale,
        completed: incoming.completed,
        expiresAt,
        externalRef: orderReference,
        accessTokenEncrypted: encryptCredential(incoming.accessToken),
        rawResource: incoming.raw as Prisma.InputJsonValue,
      },
    });

    await tx.verificationLog.create({
      data: {
        orderId: order.id,
        vendorId: vendor.id,
        step: 'INCOMING_PAYMENT_CREATED',
        status: 'INFO',
        message: `Created vendor-side incoming payment (${mode}) for ${orderReference}`,
        evidence: {
          incomingPaymentId: incoming.id,
          walletAddress: primaryWallet.walletAddressUrl,
          settlementAmountMinor: settlementAmountMinor.toString(),
          settlementAssetCode,
        },
      },
    });

    await recordAuditLog(
      {
        actorUserId: params.actorUserId,
        actorRole: params.actorRole,
        action: 'ORDER_CREATED',
        entityType: 'Order',
        entityId: order.id,
        previousState: 'CREATED',
        newState: 'AWAITING_PAYMENT',
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        metadata: {
          orderReference,
          vendorId: vendor.id,
          paymentMode: mode,
        },
      },
      tx
    );

    return { order, paymentRequest, incomingRecord };
  });

  return serializeBigInt({
    ...created,
    qrDataUrl,
  });
}

export async function createOrderQuote(params: {
  orderId: string;
  studentUserId?: string;
  senderWalletId?: string;
  senderPaymentPointer?: string;
  scenario?: SimulationScenario;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      incomingPayments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!order) throw new Error('Order not found');
  if (order.status === 'PAID') throw new Error('Order is already PAID');
  if (order.expiresAt.getTime() <= Date.now()) {
    await prisma.order.update({
      where: { id: order.id },
      data: { status: 'EXPIRED' },
    });
    throw new Error('Order has expired');
  }

  const incoming = order.incomingPayments[0];
  if (!incoming) throw new Error('Order has no incoming payment resource');

  const profile = params.studentUserId ? await prisma.studentProfile.findUnique({
    where: { userId: params.studentUserId },
  }) : null;
  if (params.studentUserId && !profile) throw new Error('Student profile not found');
  if (params.studentUserId && order.studentUserId && order.studentUserId !== params.studentUserId) {
    throw new Error('Order is already associated with another student');
  }

  const adapter = getPaymentAdapter(order.paymentMode);

  let senderWallet = params.senderWalletId
    ? await prisma.walletAddress.findUnique({
        where: { id: params.senderWalletId },
      })
    : null;

  if (senderWallet && params.studentUserId && profile?.defaultWalletId !== senderWallet.id) {
    throw new Error('Selected wallet is not connected to this student account');
  }

  if (!senderWallet && params.senderPaymentPointer) {
    const connected = profile?.defaultWalletId
      ? await prisma.walletAddress.findUnique({ where: { id: profile.defaultWalletId } })
      : null;
    if (connected && connected.paymentPointer === params.senderPaymentPointer) {
      senderWallet = connected;
    } else if (params.studentUserId) {
      throw new Error('Connect this wallet to your student account before paying');
    }
    if (!senderWallet) {
      const discovered = await adapter.discoverWalletAddress(params.senderPaymentPointer);
      senderWallet = await prisma.walletAddress.upsert({
        where: { paymentPointer: discovered.paymentPointer },
        create: {
          paymentPointer: discovered.paymentPointer,
          walletAddressUrl: discovered.id,
          providerName: discovered.providerName,
          assetCode: discovered.assetCode,
          assetScale: discovered.assetScale,
          authServerUrl: discovered.authServer,
          resourceServerUrl: discovered.resourceServer,
          publicName: discovered.publicName,
          isSimulated: discovered.isSimulated,
        },
        update: { lastDiscoveredAt: new Date() },
      });
    }
  }

  if (!senderWallet && profile?.defaultWalletId) {
    senderWallet = await prisma.walletAddress.findUnique({
      where: { id: profile.defaultWalletId },
    });
  }

  if (!senderWallet) {
    throw new Error('No sender wallet configured for student');
  }

  const providerQuote = await adapter.createQuote({
    senderWallet: {
      id: senderWallet.walletAddressUrl,
      paymentPointer: senderWallet.paymentPointer,
      publicName: senderWallet.publicName ?? undefined,
      assetCode: senderWallet.assetCode,
      assetScale: senderWallet.assetScale,
      authServer: senderWallet.authServerUrl,
      resourceServer: senderWallet.resourceServerUrl,
      providerName: senderWallet.providerName,
      isSimulated: order.paymentMode === 'SIMULATION',
    },
    incomingPaymentId: incoming.openPaymentsResourceId,
    scenario: params.scenario,
  });

  const quote = await prisma.$transaction(async (tx) => {
    const q = await tx.quote.create({
      data: {
        orderId: order.id,
        incomingPaymentId: incoming.id,
        senderWalletId: senderWallet.id,
        openPaymentsQuoteId: providerQuote.id,
        debitAmountMinor: BigInt(providerQuote.debitAmount.value),
        debitAssetCode: providerQuote.debitAmount.assetCode,
        debitAssetScale: providerQuote.debitAmount.assetScale,
        receiveAmountMinor: BigInt(providerQuote.receiveAmount.value),
        receiveAssetCode: providerQuote.receiveAmount.assetCode,
        receiveAssetScale: providerQuote.receiveAmount.assetScale,
        feeAmountMinor: providerQuote.feeAmountMinor
          ? BigInt(providerQuote.feeAmountMinor)
          : null,
        exchangeRateDisplay: providerQuote.exchangeRateDisplay ?? null,
        expiresAt: providerQuote.expiresAt
          ? new Date(providerQuote.expiresAt)
          : null,
        status:
          params.scenario === 'EXPIRED_QUOTE' ? 'EXPIRED' : 'ACTIVE',
        rawResource: providerQuote.raw as Prisma.InputJsonValue,
      },
    });

    if (params.studentUserId) {
      const claimedOrder = await tx.order.updateMany({
        where: {
          id: order.id,
          OR: [{ studentUserId: null }, { studentUserId: params.studentUserId }],
        },
        data: {
          studentUserId: params.studentUserId,
          status: order.status === 'AWAITING_PAYMENT' ? 'AUTHORIZATION_REQUIRED' : order.status,
        },
      });
      if (claimedOrder.count !== 1) throw new Error('Order is already associated with another student');
    } else if (order.status === 'AWAITING_PAYMENT') {
      await tx.order.update({ where: { id: order.id }, data: { status: 'AUTHORIZATION_REQUIRED' } });
    }

    await tx.verificationLog.create({
      data: {
        orderId: order.id,
        vendorId: order.vendorId,
        step: 'QUOTE_CREATED',
        status: 'INFO',
        message: `Quote generated (${providerQuote.debitAmount.value} ${providerQuote.debitAmount.assetCode} debit -> ${providerQuote.receiveAmount.value} ${providerQuote.receiveAmount.assetCode} receive)`,
        evidence: {
          quoteId: providerQuote.id,
          debitAmount: providerQuote.debitAmount,
          receiveAmount: providerQuote.receiveAmount,
          expiresAt: providerQuote.expiresAt,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    return q;
  });

  return serializeBigInt(quote);
}

export async function initiateGnapAuthorization(params: {
  orderId: string;
  quoteId: string;
  userId?: string;
  appBaseUrl?: string;
  scenario?: SimulationScenario;
}) {
  const quote = await prisma.quote.findUnique({
    where: { id: params.quoteId },
    include: { order: true, senderWallet: true },
  });

  if (!quote || quote.orderId !== params.orderId) {
    throw new Error('Quote not found for order');
  }
  if (params.userId && quote.order.studentUserId !== params.userId) {
    throw new Error('Quote is not owned by this student account');
  }

  if (quote.expiresAt && quote.expiresAt.getTime() <= Date.now()) {
    await prisma.$transaction([
      prisma.quote.update({
        where: { id: quote.id },
        data: { status: 'EXPIRED' },
      }),
      prisma.order.update({
        where: { id: quote.orderId },
        data: { status: 'EXPIRED' },
      }),
    ]);
    throw new Error('Quote has expired. Please request a fresh quote.');
  }

  const nonce = crypto.randomBytes(16).toString('hex');
  const appBase = (
    params.appBaseUrl ||
    process.env.APP_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
  const redirectCallbackUrl = `${appBase}/api/payments/gnap/callback?orderId=${quote.orderId}&nonce=${nonce}`;

  const adapter = getPaymentAdapter(quote.order.paymentMode);
  const grantResp = await adapter.requestOutgoingPaymentGrant({
    senderWallet: {
      id: quote.senderWallet.walletAddressUrl,
      paymentPointer: quote.senderWallet.paymentPointer,
      publicName: quote.senderWallet.publicName ?? undefined,
      assetCode: quote.senderWallet.assetCode,
      assetScale: quote.senderWallet.assetScale,
      authServer: quote.senderWallet.authServerUrl,
      resourceServer: quote.senderWallet.resourceServerUrl,
      providerName: quote.senderWallet.providerName,
      isSimulated: quote.order.paymentMode === 'SIMULATION',
    },
    debitAmount: {
      value: quote.debitAmountMinor.toString(),
      assetCode: quote.debitAssetCode,
      assetScale: quote.debitAssetScale,
    },
    receiveAmount: {
      value: quote.receiveAmountMinor.toString(),
      assetCode: quote.receiveAssetCode,
      assetScale: quote.receiveAssetScale,
    },
    redirectCallbackUrl,
    nonce,
    scenario: params.scenario,
  });

  const session = await prisma.authorizationSession.create({
    data: {
      orderId: quote.orderId,
      quoteId: quote.id,
      userId: params.userId ?? null,
      senderWalletId: quote.senderWalletId,
      authServerUrl: quote.senderWallet.authServerUrl,
      nonce,
      continueUri: grantResp.continueUri ?? null,
      continueToken: encryptCredential(grantResp.continueAccessToken),
      redirectUri: grantResp.interactRedirectUri ?? null,
      accessToken: encryptCredential(grantResp.accessToken),
      status: grantResp.status,
      expiresAt: new Date(Date.now() + 10 * 60_000),
      // Provider grant responses can contain bearer credentials. Persist only
      // the encrypted token fields above, never the unredacted provider payload.
      rawGrantResponse: Prisma.JsonNull,
    },
  });

  await prisma.verificationLog.create({
    data: {
      orderId: quote.orderId,
      vendorId: quote.order.vendorId,
      step: 'GNAP_GRANT_REQUESTED',
      status: 'INFO',
      message: `GNAP authorization grant initiated (${grantResp.status})`,
      evidence: {
        authSessionId: session.id,
        authServer: quote.senderWallet.authServerUrl,
        status: grantResp.status,
      },
    },
  });

  return serializeBigInt(session);
}

export async function finalizeGnapAndSubmitOutgoing(params: {
  orderId: string;
  authSessionId: string;
  interactRef: string;
  decision: 'APPROVE' | 'DECLINE';
  idempotencyKey: string;
  scenario?: SimulationScenario;
  actorUserId?: string;
  actorRole?: string;
}) {
  const session = await prisma.authorizationSession.findUnique({
    where: { id: params.authSessionId },
    include: {
      order: { include: { vendor: true } },
      quote: { include: { incomingPayment: true } },
      senderWallet: true,
    },
  });

  if (!session || session.orderId !== params.orderId) {
    throw new Error('Authorization session not found');
  }
  if (
    params.actorUserId &&
    session.userId !== params.actorUserId &&
    params.actorRole !== 'ADMIN'
  ) {
    throw new Error('Authorization session is not owned by this student account');
  }
  if (session.status === 'CALLBACK_RECEIVED' && session.interactRef !== params.interactRef) {
    throw new Error('Interaction reference does not match the validated wallet callback');
  }
  if (session.status === 'GRANTED' && session.interactRef !== null) {
    throw new Error('Authorization session has already been submitted');
  }

  if (session.order.status === 'PAID') {
    throw new Error('Order has already been paid and verified');
  }
  if (session.expiresAt && session.expiresAt.getTime() <= Date.now()) {
    await prisma.$transaction(async (tx) => {
      await tx.authorizationSession.update({
        where: { id: session.id },
        data: { status: 'EXPIRED', continueToken: null, accessToken: null },
      });
      const current = await tx.order.findUniqueOrThrow({ where: { id: session.orderId } });
      if (current.status !== 'EXPIRED') {
        assertValidTransition(current.status, 'EXPIRED');
        await tx.order.update({ where: { id: current.id }, data: { status: 'EXPIRED' } });
      }
      await tx.verificationLog.create({
        data: {
          orderId: session.orderId,
          vendorId: session.order.vendorId,
          step: 'AUTHORIZATION_SESSION_EXPIRED',
          status: 'FAIL',
          message: 'Payment authorization session expired before submission',
        },
      });
    });
    return { status: 'EXPIRED' as PaymentStatus, verified: false, message: 'Authorization session expired' };
  }

  if (params.decision === 'DECLINE' || params.scenario === 'DECLINED') {
    assertValidTransition(session.order.status, 'DECLINED');
    await prisma.$transaction([
      prisma.authorizationSession.update({
        where: { id: session.id },
        data: {
          status: 'DENIED',
          interactRef: params.interactRef,
          continueToken: null,
          accessToken: null,
        },
      }),
      prisma.order.update({
        where: { id: session.orderId },
        data: { status: 'DECLINED' },
      }),
      prisma.verificationLog.create({
        data: {
          orderId: session.orderId,
          vendorId: session.order.vendorId,
          step: 'GNAP_CONSENT_DECLINED',
          status: 'FAIL',
          message: 'Student declined wallet payment authorization',
        },
      }),
      prisma.auditLog.create({
        data: {
          actorUserId: params.actorUserId ?? null,
          actorRole: params.actorRole ?? 'STUDENT',
          action: 'ORDER_AUTHORIZATION_DECLINED',
          entityType: 'Order',
          entityId: session.orderId,
          previousState: session.order.status,
          newState: 'DECLINED',
        },
      }),
    ]);

    return {
      status: 'DECLINED' as PaymentStatus,
      verified: false,
      message: 'Payment authorization declined by student',
    };
  }

  // Check quote expiry before continuing grant
  if (
    session.quote.expiresAt &&
    session.quote.expiresAt.getTime() <= Date.now()
  ) {
    await prisma.$transaction([
      prisma.quote.update({
        where: { id: session.quoteId },
        data: { status: 'EXPIRED' },
      }),
      prisma.order.update({
        where: { id: session.orderId },
        data: { status: 'EXPIRED' },
      }),
      prisma.verificationLog.create({
        data: {
          orderId: session.orderId,
          vendorId: session.order.vendorId,
          step: 'QUOTE_EXPIRED',
          status: 'FAIL',
          message: 'Quote expired before outgoing payment authorization completed',
        },
      }),
    ]);
    return {
      status: 'EXPIRED' as PaymentStatus,
      verified: false,
      message: 'Quote expired before payment submission',
    };
  }

  const adapter = getPaymentAdapter(session.order.paymentMode);
  const existingOutgoing = await prisma.outgoingPayment.findFirst({
    where: { orderId: session.orderId, quoteId: session.quoteId },
  });
  if (existingOutgoing) {
    const verification = await verifyOrderPayment({
      orderId: session.orderId,
      triggerSource: 'STUDENT_RETURN',
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      scenario: params.scenario,
    });
    return {
      status: verification.newStatus,
      verified: verification.verified,
      message: verification.message,
      verification,
      duplicatePrevented: true,
    };
  }

  const claimedSession = await prisma.authorizationSession.updateMany({
    where: { id: session.id, status: session.status },
    data: { status: 'SUBMITTING' },
  });
  if (claimedSession.count !== 1) {
    throw new Error('Payment authorization is already being submitted');
  }

  let continued: ProviderGrantResponse;
  const existingAccessToken = decryptCredential(session.accessToken);
  if (session.status === 'GRANTED' && existingAccessToken && !session.continueToken) {
    continued = { status: 'GRANTED', accessToken: existingAccessToken, raw: {} };
  } else {
    try {
      continued = await adapter.continueGrant({
        continueUri: session.continueUri || '',
        continueAccessToken: decryptCredential(session.continueToken) || '',
        interactRef: params.interactRef,
        scenario: params.scenario,
      });
    } catch (error) {
      // A continuation request may have succeeded remotely before a network
      // failure. Keep the session claimed until status reconciliation can decide.
      await prisma.authorizationSession.update({
        where: { id: session.id },
        data: { status: 'SUBMISSION_UNCERTAIN' },
      });
      throw error;
    }
  }

  if (continued.status !== 'GRANTED' || !continued.accessToken) {
    await prisma.$transaction([
      prisma.authorizationSession.update({
        where: { id: session.id },
        data: { status: 'DENIED', continueToken: null, accessToken: null },
      }),
      prisma.order.update({
        where: { id: session.orderId },
        data: { status: 'DECLINED' },
      }),
    ]);
    return {
      status: 'DECLINED' as PaymentStatus,
      verified: false,
      message: 'Authorization server denied grant continuation',
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.authorizationSession.update({
      where: { id: session.id },
      data: {
        status: 'GRANTED',
        interactRef: params.interactRef,
        accessToken: encryptCredential(continued.accessToken),
        continueToken: null,
      },
    });
    // Only one authorization session may advance an order to submission.
    // Multiple quotes or browser sessions for a public checkout link must not
    // create multiple provider debits for the same order.
    const claimedOrder = await tx.order.updateMany({
      where: { id: session.orderId, status: 'AUTHORIZATION_REQUIRED' },
      data: { status: 'AUTHORIZED' },
    });
    if (claimedOrder.count !== 1) {
      throw new Error('This order already has an active or completed payment attempt');
    }
    await tx.verificationLog.create({
      data: {
        orderId: session.orderId,
        vendorId: session.order.vendorId,
        step: 'GNAP_GRANT_AUTHORIZED',
        status: 'PASS',
        message: 'Student wallet consent granted scoped outgoing-payment access token',
      },
    });
  });

  const processingClaim = await prisma.order.updateMany({
    where: { id: session.orderId, status: 'AUTHORIZED' },
    data: { status: 'PROCESSING' },
  });
  if (processingClaim.count !== 1) throw new Error('Payment submission has already been claimed');

  const outgoingResp = await adapter.createOutgoingPayment({
    senderWallet: {
      id: session.senderWallet.walletAddressUrl,
      paymentPointer: session.senderWallet.paymentPointer,
      publicName: session.senderWallet.publicName ?? undefined,
      assetCode: session.senderWallet.assetCode,
      assetScale: session.senderWallet.assetScale,
      authServer: session.senderWallet.authServerUrl,
      resourceServer: session.senderWallet.resourceServerUrl,
      providerName: session.senderWallet.providerName,
      isSimulated: session.order.paymentMode === 'SIMULATION',
    },
    quoteId: session.quote.openPaymentsQuoteId,
    accessToken: continued.accessToken,
    idempotencyKey: params.idempotencyKey,
    scenario: params.scenario,
  });

  await prisma.outgoingPayment.create({
    data: {
      orderId: session.orderId,
      quoteId: session.quoteId,
      senderWalletId: session.senderWalletId,
      openPaymentsResourceId: outgoingResp.id,
      debitAmountMinor: BigInt(outgoingResp.debitAmount.value),
      sentAmountMinor: BigInt(outgoingResp.sentAmount.value),
      debitAssetCode: outgoingResp.debitAmount.assetCode,
      debitAssetScale: outgoingResp.debitAmount.assetScale,
      receiveAmountMinor: BigInt(outgoingResp.receiveAmount.value),
      receiveAssetCode: outgoingResp.receiveAmount.assetCode,
      receiveAssetScale: outgoingResp.receiveAmount.assetScale,
      status: outgoingResp.failed ? 'FAILED' : 'SUBMITTED',
      failed: outgoingResp.failed,
      failureReason: outgoingResp.failureReason ?? null,
      idempotencyKey: params.idempotencyKey,
      rawResource: outgoingResp.raw as Prisma.InputJsonValue,
    },
  });

  await prisma.authorizationSession.update({
    where: { id: session.id },
    data: { accessToken: null, continueToken: null },
  });

  await prisma.verificationLog.create({
    data: {
      orderId: session.orderId,
      vendorId: session.order.vendorId,
      step: 'OUTGOING_PAYMENT_SUBMITTED',
      status: outgoingResp.failed ? 'FAIL' : 'INFO',
      message: outgoingResp.failed
        ? `Outgoing payment failed: ${outgoingResp.failureReason}`
        : 'Outgoing payment submitted to sender wallet resource server; awaiting independent vendor verification',
      evidence: {
        outgoingPaymentId: outgoingResp.id,
        failed: outgoingResp.failed,
      },
    },
  });

  if (outgoingResp.failed) {
    await prisma.order.update({
      where: { id: session.orderId },
      data: { status: 'FAILED' },
    });
    return {
      status: 'FAILED' as PaymentStatus,
      verified: false,
      message: outgoingResp.failureReason || 'Outgoing payment failed',
    };
  }

  // CORE INVARIANT: Never trust outgoing payment response alone.
  // Always invoke the independent Payment Verification Engine against the vendor's incoming payment.
  const verification = await verifyOrderPayment({
    orderId: session.orderId,
    triggerSource: 'STUDENT_RETURN',
    actorUserId: params.actorUserId,
    actorRole: params.actorRole,
    scenario: params.scenario,
  });

  return {
    status: verification.newStatus,
    verified: verification.verified,
    message: verification.message,
    verification,
  };
}
