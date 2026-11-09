const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // 1. Inserăm un utilizator
  const user = await prisma.utilizator.create({
    data: { 
      Username: 'RuiPaulino', 
      Email: 'rui@test.ro', 
      ParolaHash: 'hash123' 
    },
  });
  
  // 2. Inserăm un joc
  const joc = await prisma.joc.create({
    data: { 
      Titlu: 'EA Sports FC 25', 
      Format: '1v1' 
    },
  });
  
  console.log('Datele au fost inserate cu succes!');
}

main()
  .catch(e => console.error(e))
  .finally(async () => { 
    await prisma.$disconnect(); 
  });