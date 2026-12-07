// 담당자(Staff) 초기 등록 스크립트.
// 실제 담당자 정보는 저장소에 올리지 않는다: prisma/staff.local.json(.gitignore 대상)에
// staff.example.json 형식으로 작성한 뒤 `npm run seed`를 실행한다.
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const LOCAL_FILE = path.join(__dirname, 'staff.local.json');

async function main() {
  if (!fs.existsSync(LOCAL_FILE)) {
    console.log('prisma/staff.local.json 이 없습니다. staff.example.json 을 복사해 실제 담당자 정보를 채운 뒤 다시 실행하세요.');
    return;
  }
  const staffList = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
  for (const staff of staffList) {
    await prisma.staff.upsert({
      where: { employeeId: staff.employeeId },
      update: { name: staff.name, secretKey: staff.secretKey },
      create: staff,
    });
  }
  console.log(`Seeded ${staffList.length} staff members.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
