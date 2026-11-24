"use client"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Pencil, Trash2 } from "lucide-react"
import { stickyActionsClassName } from "@/components/table-scroll-area"
import type { Plan } from "@/hooks/use-plans"
import { formatCurrency } from "@/lib/format"

interface PlansTableProps {
  plans: Plan[]
  onEdit: (plan: Plan) => void
  onDelete: (plan: Plan) => void
}

export function PlansTable({ plans, onEdit, onDelete }: PlansTableProps) {
  const formatLimit = (limit: number | null) => (limit === null ? "Unlimited" : limit.toString())

  return (
    <Table>
      <TableHeader className="bg-background sticky top-0 z-10">
        <TableRow>
          <TableHead className="w-[60px]">ID</TableHead>
          <TableHead>Name</TableHead>
          <TableHead className="text-right">Price/mo</TableHead>
          <TableHead className="text-right">Data</TableHead>
          <TableHead className="text-right">Minutes</TableHead>
          <TableHead className="text-right">SMS</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className={stickyActionsClassName}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {plans.map((plan) => (
          <TableRow key={plan.id}>
            <TableCell className="font-medium">{plan.id}</TableCell>
            <TableCell>{plan.name}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatCurrency(plan.monthly_price)}
            </TableCell>
            <TableCell className="text-right">
              {formatLimit(plan.data_limit_gb)}
              {plan.data_limit_gb ? " GB" : ""}
            </TableCell>
            <TableCell className="text-right">{formatLimit(plan.minutes_limit)}</TableCell>
            <TableCell className="text-right">{formatLimit(plan.sms_limit)}</TableCell>
            <TableCell>
              <span
                className={`rounded-full px-2 py-1 text-xs font-medium ${plan.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
              >
                {plan.is_active ? "Active" : "Inactive"}
              </span>
            </TableCell>
            <TableCell className={stickyActionsClassName}>
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit plan ${plan.id}`}
                  onClick={() => onEdit(plan)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete plan ${plan.id}`}
                  onClick={() => onDelete(plan)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
