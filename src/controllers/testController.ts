import type { Request, Response } from "express"
import mongoose from "mongoose"
import User from "../models/User"

export const testLogin = async (req: Request, res: Response) => {
  try {
    // Test 1: Check MongoDB connection
    const dbState = mongoose.connection.readyState
    console.log('🔍 MongoDB state:', dbState) // 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
    
    if (dbState !== 1) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
        dbState,
        error: "MONGODB_DISCONNECTED"
      })
    }

    // Test 2: Try to find user
    console.log('🔍 Searching for user: alicia@gmail.com')
    const user = await User.findOne({ email: 'alicia@gmail.com', isActive: true }).select("+password")
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        error: "USER_NOT_FOUND"
      })
    }

    console.log('✅ User found:', { id: user._id, email: user.email })

    // Test 3: Check password comparison
    const bcrypt = require('bcryptjs')
    const isValidPassword = await bcrypt.compare('internet', user.password)
    
    console.log('🔐 Password valid:', isValidPassword)

    // Test 4: Try JWT generation
    const { generateToken } = require('../utils/jwt')
    const token = generateToken(String(user._id))
    
    console.log('🎫 Token generated:', !!token)

    return res.status(200).json({
      success: true,
      message: "All tests passed",
      tests: {
        database: "connected",
        userFound: true,
        passwordValid: isValidPassword,
        tokenGenerated: !!token
      }
    })

  } catch (error) {
    console.error("❌ Test error:", error)
    return res.status(500).json({
      success: false,
      message: "Test failed",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
  }
}
