import { PaymentMode } from '@prisma/client';

export type CapabilityStatus = 'implemented' | 'unsupported';

export interface ProviderRegistration {
  id: string;
  name: string;
  mode: PaymentMode;
  integrationClass: 'simulation' | 'open-payments-test';
  operationalStatus: 'simulation-only' | 'code-present-unverified';
  capabilities: {
    walletDiscovery: CapabilityStatus;
    incomingPayments: CapabilityStatus;
    quotes: CapabilityStatus;
    outgoingPayments: CapabilityStatus;
    grantContinuation: CapabilityStatus;
    webhookVerification: CapabilityStatus;
    peerToPeer: CapabilityStatus;
    refunds: CapabilityStatus;
  };
}

// These describe code paths only. The Rafiki entry is deliberately unverified;
// no live settlement or Ethiopian provider partnership is implied.
export const PROVIDER_REGISTRY: ProviderRegistration[] = [
  {
    id: 'jpay-simulation',
    name: 'JPay Verify Simulation',
    mode: 'SIMULATION',
    integrationClass: 'simulation',
    operationalStatus: 'simulation-only',
    capabilities: {
      walletDiscovery: 'implemented',
      incomingPayments: 'implemented',
      quotes: 'implemented',
      outgoingPayments: 'implemented',
      grantContinuation: 'implemented',
      webhookVerification: 'implemented',
      peerToPeer: 'unsupported',
      refunds: 'unsupported',
    },
  },
  {
    id: 'rafiki-open-payments-test',
    name: 'Rafiki Open Payments test adapter',
    mode: 'REAL_TEST_INTEGRATION',
    integrationClass: 'open-payments-test',
    operationalStatus: 'code-present-unverified',
    capabilities: {
      walletDiscovery: 'implemented',
      incomingPayments: 'implemented',
      quotes: 'implemented',
      outgoingPayments: 'implemented',
      grantContinuation: 'implemented',
      webhookVerification: 'implemented',
      peerToPeer: 'unsupported',
      refunds: 'unsupported',
    },
  },
];
