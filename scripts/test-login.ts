import 'dotenv/config'
import mainPrisma from '../lib/prisma-main'
import bcrypt from 'bcryptjs'

async function testLogin() {
  try {
    const email = "store03@a.com"
    const password = "password123" // Default password if it was set
    
    console.log(`\n🔐 Testing login for: ${email}`)
    
    const user = await mainPrisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        name: true,
        role: true,
        isActive: true,
      },
    })

    if (!user) {
      console.log('❌ User not found')
      console.log('\n💡 Available users:')
      const users = await mainPrisma.user.findMany({
        select: { email: true, name: true },
      })
      users.forEach(u => console.log(`  - ${u.email} (${u.name || 'No name'})`))
      return
    }

    console.log('✅ User found:', {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      hasPassword: !!user.password,
    })

    if (!user.password) {
      console.log('\n❌ User has no password set!')
      console.log('🔧 Setting default password: password123')
      
      const hashedPassword = await bcrypt.hash('password123', 10)
      await mainPrisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      })
      
      console.log('✅ Password set successfully!')
    } else {
      // Test the password
      const isValid = await bcrypt.compare(password, user.password)
      console.log('\n🔑 Testing password "password123":', isValid ? '✅ Valid' : '❌ Invalid')
      
      if (!isValid) {
        console.log('🔧 Resetting password to: password123')
        const hashedPassword = await bcrypt.hash('password123', 10)
        await mainPrisma.user.update({
          where: { id: user.id },
          data: { password: hashedPassword },
        })
        console.log('✅ Password reset successfully!')
      }
    }

    console.log('\n📋 Login credentials:')
    console.log(`  Email: ${email}`)
    console.log(`  Password: password123`)
    console.log(`\n🌐 Login URL: http://localhost:3000/login`)

  } catch (error) {
    console.error('Error:', error)
  } finally {
    await mainPrisma.$disconnect()
  }
}

testLogin()
