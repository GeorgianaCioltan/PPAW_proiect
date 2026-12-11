const crypto = require('node:crypto');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function hashDemoPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  const existingUser = await prisma.utilizator.findFirst({
    where: { Username: 'RuiPaulino' }
  });
  if (!existingUser) {
    await prisma.utilizator.create({
      data: {
        Username: 'RuiPaulino',
        Email: 'rui@test.ro',
        ParolaHash: hashDemoPassword(process.env.SEED_DEMO_PASSWORD || 'demo-seed-password')
      }
    });
  }

  const existingJoc = await prisma.joc.findFirst({
    where: { Titlu: 'EA Sports FC 25' }
  });
  if (!existingJoc) {
    await prisma.joc.create({
      data: {
        Titlu: 'EA Sports FC 25',
        Format: '1v1'
      }
    });
  }

  console.log('Datele de test au fost verificate/inserate cu succes!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
