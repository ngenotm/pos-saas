"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { IconMail, IconClock, IconCheck } from "@tabler/icons-react"
import Link from "next/link"

const PLANS = [
  {
    value: "STARTER",
    label: "Starter",
    description: "Perfect for small businesses",
    features: ["1 store", "5 users", "100 products"],
  },
  {
    value: "PROFESSIONAL",
    label: "Professional",
    description: "For growing businesses",
    features: ["5 stores", "20 users", "1,000 products"],
  },
  {
    value: "ENTERPRISE",
    label: "Enterprise",
    description: "For large organizations",
    features: ["Unlimited stores", "100 users", "Unlimited products"],
  },
]

export function TenantSignupForm({ ...props }: React.ComponentProps<typeof Card>) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [step, setStep] = useState(1) // 1: Business Info, 2: User Info, 3: OTP Verification
  
  // Business info
  const [tenantName, setTenantName] = useState("")
  const [plan, setPlan] = useState("STARTER")
  
  // User info
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  // OTP state
  const [otp, setOtp] = useState("")
  const [otpSent, setOtpSent] = useState(false)
  const [remainingTime, setRemainingTime] = useState(600) // 10 minutes in seconds
  const [canResend, setCanResend] = useState(false)

  // Timer for OTP expiration
  useEffect(() => {
    if (step === 3 && remainingTime > 0) {
      const timer = setInterval(() => {
        setRemainingTime((prev) => {
          if (prev <= 1) {
            clearInterval(timer)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      // Allow resend after 1 minute
      if (remainingTime === 540) { // 9 minutes remaining
        setCanResend(true)
      }

      return () => clearInterval(timer)
    }
  }, [step, remainingTime])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const handleSendOTP = async () => {
    setError("")
    setIsLoading(true)

    try {
      const response = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          name,
          tenantName: tenantName.trim(),
          plan,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to send OTP")
      }

      setOtpSent(true)
      setRemainingTime(600) // Reset timer
      setCanResend(false)
      setStep(3)
    } catch (err: any) {
      setError(err.message || "Failed to send OTP. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit code")
      return
    }

    setError("")
    setIsLoading(true)

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          otp,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Invalid OTP")
      }

      // Auto login after successful verification
      const signInResult = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (signInResult?.error) {
        setError("Account created but login failed. Please login manually.")
        setTimeout(() => {
          router.push("/login")
        }, 2000)
        return
      }

      // Redirect to dashboard
      router.push("/dashboard")
    } catch (err: any) {
      setError(err.message || "Verification failed. Please try again.")
      setOtp("") // Clear OTP on error
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOTP = async () => {
    setOtp("")
    setCanResend(false)
    await handleSendOTP()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Validation
    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      return
    }

    if (!tenantName.trim()) {
      setError("Business name is required")
      return
    }

    // Send OTP instead of creating account directly
    await handleSendOTP()
  }

  if (step === 1) {
    return (
      <Card {...props}>
        <CardHeader>
          <CardTitle>Start Your Free Trial</CardTitle>
          <CardDescription>
            Create your business account and start your 14-day free trial
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => {
            e.preventDefault()
            if (tenantName.trim()) {
              setStep(2)
            } else {
              setError("Business name is required")
            }
          }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="tenantName">Business Name *</FieldLabel>
                <Input
                  id="tenantName"
                  type="text"
                  placeholder="My Awesome Store"
                  value={tenantName}
                  onChange={(e) => {
                    setTenantName(e.target.value)
                    setError("")
                  }}
                  required
                  disabled={isLoading}
                />
                <FieldDescription>
                  This will be the name of your business in the POS system
                </FieldDescription>
              </Field>

              <Field>
                <Label htmlFor="plan">Select Plan</Label>
                <Select value={plan} onValueChange={setPlan} disabled={isLoading}>
                  <SelectTrigger id="plan">
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLANS.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        <div className="flex flex-col">
                          <span className="font-medium">{p.label}</span>
                          <span className="text-xs text-muted-foreground">
                            {p.description}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  {PLANS.find((p) => p.value === plan)?.features.join(" • ")}
                </FieldDescription>
              </Field>

              {error && (
                <div className="text-sm text-destructive">{error}</div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                Continue
              </Button>

              <FieldDescription className="text-center">
                Already have an account?{" "}
                <Link href="/login" className="text-primary hover:underline">
                  Sign in
                </Link>
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    )
  }

  if (step === 2) {
    return (
      <Card {...props}>
        <CardHeader>
          <CardTitle>Create Your Account</CardTitle>
          <CardDescription>
            Business: <strong>{tenantName}</strong> • Plan: <strong>{PLANS.find(p => p.value === plan)?.label}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">Full Name *</FieldLabel>
                <Input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="email">Email *</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                />
                <FieldDescription>
                  We&apos;ll send a verification code to this email
                </FieldDescription>
              </Field>

              <Separator />

              <Field>
                <FieldLabel htmlFor="password">Password *</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  minLength={8}
                />
                <FieldDescription>
                  Must be at least 8 characters long
                </FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="confirm-password">
                  Confirm Password *
                </FieldLabel>
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={isLoading}
                  minLength={8}
                />
              </Field>

              {error && (
                <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
                  {error}
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                  disabled={isLoading}
                  className="w-full"
                >
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full"
                >
                  {isLoading ? "Sending Code..." : "Continue"}
                </Button>
              </div>

              <FieldDescription className="text-center text-xs">
                By creating an account, you agree to our Terms of Service and Privacy Policy
              </FieldDescription>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    )
  }

  // Step 3: OTP Verification
  return (
    <Card {...props}>
      <CardHeader>
        <div className="flex items-center justify-center mb-4">
          <div className="rounded-full bg-primary/10 p-3">
            <IconMail className="h-8 w-8 text-primary" />
          </div>
        </div>
        <CardTitle className="text-center">Verify Your Email</CardTitle>
        <CardDescription className="text-center">
          We&apos;ve sent a 6-digit code to<br />
          <strong>{email}</strong>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => {
          e.preventDefault()
          handleVerifyOTP()
        }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="otp" className="text-center">
                Enter Verification Code
              </FieldLabel>
              <div className="flex justify-center">
                <InputOTP
                  maxLength={6}
                  value={otp}
                  onChange={(value) => {
                    setOtp(value)
                    setError("")
                  }}
                  disabled={isLoading || remainingTime === 0}
                >
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <FieldDescription className="text-center">
                {remainingTime > 0 ? (
                  <span className="flex items-center justify-center gap-1">
                    <IconClock className="h-4 w-4" />
                    Code expires in {formatTime(remainingTime)}
                  </span>
                ) : (
                  <span className="text-destructive">Code expired. Please request a new one.</span>
                )}
              </FieldDescription>
            </Field>

            {error && (
              <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md text-center">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={isLoading || otp.length !== 6 || remainingTime === 0}
              className="w-full"
            >
              {isLoading ? (
                "Verifying..."
              ) : (
                <>
                  <IconCheck className="h-4 w-4 mr-2" />
                  Verify & Create Account
                </>
              )}
            </Button>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={handleResendOTP}
                disabled={!canResend || isLoading || remainingTime === 0}
                className="w-full"
              >
                {!canResend && remainingTime > 0
                  ? "Resend code available in 1 minute"
                  : "Resend verification code"}
              </Button>
              
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep(2)
                  setOtp("")
                  setRemainingTime(600)
                }}
                disabled={isLoading}
                className="w-full"
              >
                Change email address
              </Button>
            </div>

            <FieldDescription className="text-center text-xs text-muted-foreground">
              Didn&apos;t receive the code? Check your spam folder or request a new code.
            </FieldDescription>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
