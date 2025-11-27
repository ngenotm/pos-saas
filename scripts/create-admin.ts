// Load environment variables FIRST before any other imports
import './load-env'

import mainPrisma from '../lib/prisma-main'
import bcrypt from 'bcryptjs'

async function main() {
  const hashedPassword = await bcrypt.hash('admin123', 10)
  
  const admin = await mainPrisma.user.create({
    data: {
      email: 'admin@possaas.com',
      password: hashedPassword,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true
    }
  })
  
  console.log('✅ Admin created:', admin)
}

main()
  .catch(console.error)
  .finally(() => mainPrisma.$disconnect())