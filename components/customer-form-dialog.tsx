"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Customer, CustomerCreate, CustomerUpdate } from "@/hooks/use-customers"
import type { Plan } from "@/hooks/use-plans"
import { formatCurrency } from "@/lib/format"

interface CustomerFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  customer: Customer | null
  plans: Plan[]
  onSubmit: (data: CustomerCreate | CustomerUpdate) => Promise<void>
}

interface CustomerFormValues {
  firstName: string
  lastName: string
  email: string
  phone: string
  planId: string
  status: NonNullable<Customer["status"]>
  balance: string
}

function getInitialCustomerFormValues(customer: Customer | null): CustomerFormValues {
  if (!customer) {
    return {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      planId: "",
      status: "ACTIVE",
      balance: "0",
    }
  }

  return {
    firstName: customer.first_name,
    lastName: customer.last_name,
    email: customer.email,
    phone: customer.phone,
    planId: customer.plan_id?.toString() ?? "",
    status: customer.status,
    balance: customer.balance?.toString() ?? "0",
  }
}

function CustomerForm({
  customer,
  plans,
  onSubmit,
  onCancel,
}: {
  customer: Customer | null
  plans: Plan[]
  onSubmit: (data: CustomerCreate | CustomerUpdate) => Promise<void>
  onCancel: () => void
}) {
  const isEditing = customer !== null
  const initialValues = getInitialCustomerFormValues(customer)
  const [firstName, setFirstName] = useState(initialValues.firstName)
  const [lastName, setLastName] = useState(initialValues.lastName)
  const [email, setEmail] = useState(initialValues.email)
  const [phone, setPhone] = useState(initialValues.phone)
  const [planId, setPlanId] = useState(initialValues.planId)
  const [status, setStatus] = useState(initialValues.status)
  const [balance, setBalance] = useState(initialValues.balance)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError(null)
    try {
      const data: CustomerCreate | CustomerUpdate = {
        firstName,
        lastName,
        email,
        phone,
        planId: parseInt(planId),
        balance: parseFloat(balance) || 0,
        ...(isEditing && { status }),
      }
      await onSubmit(data)
      onCancel()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{isEditing ? "Edit Customer" : "Add Customer"}</DialogTitle>
        <DialogDescription>
          {isEditing
            ? "Update the customer details below."
            : "Fill in the details to create a new customer."}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 py-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">First Name</Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last Name</Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="plan">Plan</Label>
          <Select value={planId} onValueChange={setPlanId} required>
            <SelectTrigger id="plan">
              <SelectValue placeholder="Select a plan" />
            </SelectTrigger>
            <SelectContent>
              {plans
                .filter((p) => p.is_active)
                .map((plan) => (
                  <SelectItem key={plan.id} value={plan.id.toString()}>
                    {plan.name} - {formatCurrency(plan.monthly_price)}/mo
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        {isEditing && (
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as "ACTIVE" | "SUSPENDED" | "CANCELLED")}
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="balance">Balance ($)</Label>
          <Input
            id="balance"
            type="number"
            step="0.01"
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
          />
        </div>
        {submitError && (
          <p role="alert" className="text-sm text-red-500">
            {submitError}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add Customer"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  plans,
  onSubmit,
}: CustomerFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        {open && (
          <CustomerForm
            key={customer?.id ?? "new"}
            customer={customer}
            plans={plans}
            onSubmit={onSubmit}
            onCancel={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
