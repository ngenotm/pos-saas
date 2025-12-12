"use client"

import { useEffect, useState } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import {
  IconSettings,
  IconShoppingCart,
  IconReceipt2,
  IconCreditCard,
  IconReceipt,
  IconPackage,
  IconCheck,
  IconAlertCircle,
  IconTrash,
  IconPlus,
} from "@tabler/icons-react"

interface Account {
  id: string
  code: string
  name: string
  type: string
  category: string
  isActive: boolean
}

interface PaymentMethod {
  id: string
  name: string
  isCash: boolean
}

interface PaymentMethodMapping {
  paymentMethodId: string
  paymentMethodName?: string
  accountId: string
}

interface AccountMappings {
  purchaseOrder?: {
    inventoryAssetAccountId?: string
    accountsPayableAccountId?: string
    inputTaxAccountId?: string
  }
  bill?: {
    expenseAccountId?: string
    accountsPayableAccountId?: string
    inputTaxAccountId?: string
  }
  payment?: {
    methodMappings: PaymentMethodMapping[]
  }
  sales?: {
    revenueAccountId?: string
    accountsReceivableAccountId?: string
    outputTaxAccountId?: string
  }
  inventory?: {
    inventoryAssetAccountId?: string
    cogsAccountId?: string
    adjustmentAccountId?: string
  }
}

export default function AccountMappingPage() {
  const { data: session } = useSession()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([])
  const [mappings, setMappings] = useState<AccountMappings>({
    purchaseOrder: {},
    bill: {},
    payment: { methodMappings: [] },
    sales: {},
    inventory: {},
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      setLoading(true)

      // Fetch accounts
      const accountsRes = await fetch("/api/tenant/accounts?limit=1000&activeOnly=true")
      const accountsData = await accountsRes.json()
      if (accountsRes.ok) {
        setAccounts(accountsData.accounts || [])
      }

      // Fetch payment methods
      const pmRes = await fetch("/api/tenant/payment-methods")
      const pmData = await pmRes.json()
      if (pmRes.ok) {
        setPaymentMethods(pmData.paymentMethods || [])
      }

      // Fetch existing mappings
      const mappingsRes = await fetch("/api/tenant/account-mappings")
      const mappingsData = await mappingsRes.json()
      if (mappingsRes.ok && mappingsData.mappings) {
        setMappings({
          purchaseOrder: mappingsData.mappings.purchaseOrder || {},
          bill: mappingsData.mappings.bill || {},
          payment: mappingsData.mappings.payment || { methodMappings: [] },
          sales: mappingsData.mappings.sales || {},
          inventory: mappingsData.mappings.inventory || {},
        })
      }
    } catch (error) {
      console.error("Error fetching data:", error)
      toast.error("Failed to load account mappings")
    } finally {
      setLoading(false)
    }
  }

  const saveMappings = async (updatedMappings: AccountMappings) => {
    try {
      setSaving(true)

      const response = await fetch("/api/tenant/account-mappings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mappings: updatedMappings }),
      })

      const data = await response.json()

      if (response.ok) {
        toast.success("Account mappings saved successfully")
        setMappings(updatedMappings)
      } else {
        toast.error(data.error || "Failed to save mappings")
      }
    } catch (error) {
      console.error("Error saving mappings:", error)
      toast.error("Failed to save mappings")
    } finally {
      setSaving(false)
    }
  }

  const updateMapping = (category: keyof AccountMappings, field: string, value: string) => {
    const updated = { ...mappings }
    if (category === "payment") {
      // Handle payment separately
      return
    }
    updated[category] = { ...updated[category], [field]: value }
    setMappings(updated)
    saveMappings(updated)
  }

  const addPaymentMethodMapping = () => {
    const updated = { ...mappings }
    updated.payment!.methodMappings.push({
      paymentMethodId: "",
      accountId: "",
    })
    setMappings(updated)
  }

  const updatePaymentMethodMapping = (index: number, field: "paymentMethodId" | "accountId", value: string) => {
    const updated = { ...mappings }
    updated.payment!.methodMappings[index][field] = value
    
    // Add payment method name for display
    if (field === "paymentMethodId") {
      const pm = paymentMethods.find(p => p.id === value)
      if (pm) {
        updated.payment!.methodMappings[index].paymentMethodName = pm.name
      }
    }
    
    setMappings(updated)
    saveMappings(updated)
  }

  const removePaymentMethodMapping = (index: number) => {
    const updated = { ...mappings }
    updated.payment!.methodMappings.splice(index, 1)
    setMappings(updated)
    saveMappings(updated)
  }

  const getAccountDisplay = (accountId?: string) => {
    if (!accountId) return "Not configured"
    const account = accounts.find((a) => a.id === accountId)
    return account ? `${account.code} - ${account.name}` : "Unknown account"
  }

  const getAccountsByType = (types: string[]) => {
    return accounts.filter((a) => types.includes(a.type))
  }

  const getMappingCompletionStatus = (category: keyof AccountMappings) => {
    if (category === "payment") {
      const configured = mappings.payment?.methodMappings.filter(
        (m) => m.paymentMethodId && m.accountId
      ).length || 0
      const total = paymentMethods.length
      return { configured, total, percentage: total > 0 ? (configured / total) * 100 : 0 }
    }

    const categoryMappings = mappings[category]
    if (!categoryMappings) return { configured: 0, total: 0, percentage: 0 }

    const keys = Object.keys(categoryMappings)
    const configured = keys.filter((k) => categoryMappings[k as keyof typeof categoryMappings]).length
    const total = keys.length

    return { configured, total, percentage: total > 0 ? (configured / total) * 100 : 0 }
  }

  const getStatusBadge = (category: keyof AccountMappings) => {
    const status = getMappingCompletionStatus(category)
    if (status.configured === status.total && status.total > 0) {
      return (
        <Badge variant="default" className="ml-2">
          <IconCheck className="h-3 w-3 mr-1" />
          {status.configured}/{status.total} Configured
        </Badge>
      )
    } else if (status.configured > 0) {
      return (
        <Badge variant="secondary" className="ml-2">
          <IconAlertCircle className="h-3 w-3 mr-1" />
          {status.configured}/{status.total} Configured
        </Badge>
      )
    }
    return (
      <Badge variant="destructive" className="ml-2">
        <IconAlertCircle className="h-3 w-3 mr-1" />
        {status.configured}/{status.total} Configured
      </Badge>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Loading account mappings...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <IconSettings className="h-8 w-8" />
            Account Mapping Configuration
          </h1>
          <p className="text-muted-foreground mt-2">
            Configure which accounts to use for different types of transactions
          </p>
        </div>
      </div>

      <Tabs defaultValue="purchase-orders" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="purchase-orders" className="flex items-center gap-2">
            <IconShoppingCart className="h-4 w-4" />
            Purchase Orders
            {getStatusBadge("purchaseOrder")}
          </TabsTrigger>
          <TabsTrigger value="bills" className="flex items-center gap-2">
            <IconReceipt2 className="h-4 w-4" />
            Bills
            {getStatusBadge("bill")}
          </TabsTrigger>
          <TabsTrigger value="payments" className="flex items-center gap-2">
            <IconCreditCard className="h-4 w-4" />
            Payments
            {getStatusBadge("payment")}
          </TabsTrigger>
          <TabsTrigger value="sales" className="flex items-center gap-2">
            <IconReceipt className="h-4 w-4" />
            Sales
            {getStatusBadge("sales")}
          </TabsTrigger>
          <TabsTrigger value="inventory" className="flex items-center gap-2">
            <IconPackage className="h-4 w-4" />
            Inventory
            {getStatusBadge("inventory")}
          </TabsTrigger>
        </TabsList>

        {/* Purchase Orders Tab */}
        <TabsContent value="purchase-orders">
          <Card>
            <CardHeader>
              <CardTitle>Purchase Order Account Mappings</CardTitle>
              <CardDescription>
                Configure accounts for goods receipt and accounts payable
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="po-inventory">Inventory Asset Account *</Label>
                <Select
                  value={mappings.purchaseOrder?.inventoryAssetAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("purchaseOrder", "inventoryAssetAccountId", value)
                  }
                >
                  <SelectTrigger id="po-inventory">
                    <SelectValue placeholder="Select inventory asset account">
                      {getAccountDisplay(mappings.purchaseOrder?.inventoryAssetAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["ASSET"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited when goods are received (increases inventory)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="po-payable">Accounts Payable Account *</Label>
                <Select
                  value={mappings.purchaseOrder?.accountsPayableAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("purchaseOrder", "accountsPayableAccountId", value)
                  }
                >
                  <SelectTrigger id="po-payable">
                    <SelectValue placeholder="Select accounts payable account">
                      {getAccountDisplay(mappings.purchaseOrder?.accountsPayableAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["LIABILITY"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Credited when goods are received (increases liability)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="po-tax">Input Tax Account *</Label>
                <Select
                  value={mappings.purchaseOrder?.inputTaxAccountId || ""}
                  onValueChange={(value) => updateMapping("purchaseOrder", "inputTaxAccountId", value)}
                >
                  <SelectTrigger id="po-tax">
                    <SelectValue placeholder="Select input tax account">
                      {getAccountDisplay(mappings.purchaseOrder?.inputTaxAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["ASSET", "LIABILITY"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited for input tax (VAT recoverable on purchases)
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bills Tab */}
        <TabsContent value="bills">
          <Card>
            <CardHeader>
              <CardTitle>Bill Account Mappings</CardTitle>
              <CardDescription>Configure accounts for bill expenses and payables</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="bill-expense">Expense Account *</Label>
                <Select
                  value={mappings.bill?.expenseAccountId || ""}
                  onValueChange={(value) => updateMapping("bill", "expenseAccountId", value)}
                >
                  <SelectTrigger id="bill-expense">
                    <SelectValue placeholder="Select expense account">
                      {getAccountDisplay(mappings.bill?.expenseAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["EXPENSE"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited when bill is recorded (increases expenses)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bill-payable">Accounts Payable Account *</Label>
                <Select
                  value={mappings.bill?.accountsPayableAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("bill", "accountsPayableAccountId", value)
                  }
                >
                  <SelectTrigger id="bill-payable">
                    <SelectValue placeholder="Select accounts payable account">
                      {getAccountDisplay(mappings.bill?.accountsPayableAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["LIABILITY"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Credited when bill is recorded (increases liability)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bill-tax">Input Tax Account *</Label>
                <Select
                  value={mappings.bill?.inputTaxAccountId || ""}
                  onValueChange={(value) => updateMapping("bill", "inputTaxAccountId", value)}
                >
                  <SelectTrigger id="bill-tax">
                    <SelectValue placeholder="Select input tax account">
                      {getAccountDisplay(mappings.bill?.inputTaxAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["ASSET", "LIABILITY"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited for input tax (VAT recoverable on bills)
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payments Tab */}
        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <CardTitle>Payment Method Account Mappings</CardTitle>
              <CardDescription>
                Map each payment method to its corresponding bank or cash account
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {mappings.payment?.methodMappings.map((mapping, index) => (
                <div key={index} className="flex items-end gap-4 p-4 border rounded-lg">
                  <div className="flex-1 space-y-2">
                    <Label>Payment Method</Label>
                    <Select
                      value={mapping.paymentMethodId}
                      onValueChange={(value) =>
                        updatePaymentMethodMapping(index, "paymentMethodId", value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                      <SelectContent>
                        {paymentMethods.map((pm) => (
                          <SelectItem key={pm.id} value={pm.id}>
                            {pm.name} {pm.isCash && "(Cash)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex-1 space-y-2">
                    <Label>Account</Label>
                    <Select
                      value={mapping.accountId}
                      onValueChange={(value) =>
                        updatePaymentMethodMapping(index, "accountId", value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select account" />
                      </SelectTrigger>
                      <SelectContent>
                        {getAccountsByType(["ASSET"]).map((account) => (
                          <SelectItem key={account.id} value={account.id}>
                            {account.code} - {account.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removePaymentMethodMapping(index)}
                  >
                    <IconTrash className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                onClick={addPaymentMethodMapping}
                className="w-full"
              >
                <IconPlus className="h-4 w-4 mr-2" />
                Add Payment Method Mapping
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Sales Tab */}
        <TabsContent value="sales">
          <Card>
            <CardHeader>
              <CardTitle>Sales & Invoice Account Mappings</CardTitle>
              <CardDescription>
                Configure accounts for revenue and accounts receivable
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="sales-revenue">Revenue Account *</Label>
                <Select
                  value={mappings.sales?.revenueAccountId || ""}
                  onValueChange={(value) => updateMapping("sales", "revenueAccountId", value)}
                >
                  <SelectTrigger id="sales-revenue">
                    <SelectValue placeholder="Select revenue account">
                      {getAccountDisplay(mappings.sales?.revenueAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["REVENUE"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Credited when sale is made (increases revenue)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sales-receivable">Accounts Receivable Account *</Label>
                <Select
                  value={mappings.sales?.accountsReceivableAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("sales", "accountsReceivableAccountId", value)
                  }
                >
                  <SelectTrigger id="sales-receivable">
                    <SelectValue placeholder="Select accounts receivable account">
                      {getAccountDisplay(mappings.sales?.accountsReceivableAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["ASSET"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited when invoice is created (increases receivables)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sales-tax">Output Tax Account *</Label>
                <Select
                  value={mappings.sales?.outputTaxAccountId || ""}
                  onValueChange={(value) => updateMapping("sales", "outputTaxAccountId", value)}
                >
                  <SelectTrigger id="sales-tax">
                    <SelectValue placeholder="Select output tax account">
                      {getAccountDisplay(mappings.sales?.outputTaxAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["LIABILITY"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Credited for output tax (VAT payable on sales)
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Inventory Tab */}
        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle>Inventory Account Mappings</CardTitle>
              <CardDescription>
                Configure accounts for inventory management and cost of goods sold
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="inv-asset">Inventory Asset Account *</Label>
                <Select
                  value={mappings.inventory?.inventoryAssetAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("inventory", "inventoryAssetAccountId", value)
                  }
                >
                  <SelectTrigger id="inv-asset">
                    <SelectValue placeholder="Select inventory asset account">
                      {getAccountDisplay(mappings.inventory?.inventoryAssetAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["ASSET"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Tracks the value of inventory on hand
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="inv-cogs">Cost of Goods Sold Account *</Label>
                <Select
                  value={mappings.inventory?.cogsAccountId || ""}
                  onValueChange={(value) => updateMapping("inventory", "cogsAccountId", value)}
                >
                  <SelectTrigger id="inv-cogs">
                    <SelectValue placeholder="Select COGS account">
                      {getAccountDisplay(mappings.inventory?.cogsAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["EXPENSE"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Debited when inventory is sold (cost of sales)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="inv-adjustment">Inventory Adjustment Account *</Label>
                <Select
                  value={mappings.inventory?.adjustmentAccountId || ""}
                  onValueChange={(value) =>
                    updateMapping("inventory", "adjustmentAccountId", value)
                  }
                >
                  <SelectTrigger id="inv-adjustment">
                    <SelectValue placeholder="Select adjustment account">
                      {getAccountDisplay(mappings.inventory?.adjustmentAccountId)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {getAccountsByType(["EXPENSE"]).map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.code} - {account.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Used for inventory adjustments, shrinkage, or write-offs
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
