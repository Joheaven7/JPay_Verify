import { Prisma } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { encryptCredential } from '../src/lib/credential-crypto';

async function main() {
  const apply = process.argv.includes('--apply');
  const incoming = await prisma.incomingPayment.findMany({
    where: {
      accessTokenEncrypted: { not: null },
      NOT: { accessTokenEncrypted: { startsWith: 'enc:v1:' } },
    },
    select: { id: true, accessTokenEncrypted: true },
  });
  const sessions = await prisma.authorizationSession.findMany({
    where: {
      OR: [
        { continueToken: { not: null }, NOT: { continueToken: { startsWith: 'enc:v1:' } } },
        { accessToken: { not: null }, NOT: { accessToken: { startsWith: 'enc:v1:' } } },
        { rawGrantResponse: { not: Prisma.JsonNull } },
      ],
    },
    select: { id: true, continueToken: true, accessToken: true },
  });

  console.log(`Found ${incoming.length} incoming-payment credentials and ${sessions.length} authorization sessions to protect.`);
  if (!apply) {
    console.log('Dry run only. Re-run with --apply to encrypt credentials and redact stored grant responses.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const record of incoming) {
      await tx.incomingPayment.update({
        where: { id: record.id },
        data: { accessTokenEncrypted: encryptCredential(record.accessTokenEncrypted) },
      });
    }
    for (const session of sessions) {
      await tx.authorizationSession.update({
        where: { id: session.id },
        data: {
          continueToken: encryptCredential(session.continueToken),
          accessToken: encryptCredential(session.accessToken),
          rawGrantResponse: Prisma.DbNull,
        },
      });
    }
  });
  console.log('Credential encryption completed.');
}

main()
  .catch((error) => {
    console.error('Credential encryption failed:', error instanceof Error ? error.message : 'unknown error');
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
