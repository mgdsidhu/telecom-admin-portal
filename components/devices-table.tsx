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
import type { Device } from "@/hooks/use-devices"

interface DevicesTableProps {
  devices: Device[]
  onEdit: (device: Device) => void
  onDelete: (device: Device) => void
}

const statusColors: Record<string, string> = {
  AVAILABLE: "bg-green-100 text-green-800",
  ASSIGNED: "bg-blue-100 text-blue-800",
  LOST: "bg-red-100 text-red-800",
  DAMAGED: "bg-orange-100 text-orange-800",
}

export function DevicesTable({ devices, onEdit, onDelete }: DevicesTableProps) {
  return (
    <Table>
      <TableHeader className="bg-background sticky top-0 z-10">
        <TableRow>
          <TableHead className="w-[60px]">ID</TableHead>
          <TableHead>IMEI</TableHead>
          <TableHead>Model</TableHead>
          <TableHead>SIM Number</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className={stickyActionsClassName}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {devices.map((device) => (
          <TableRow key={device.id}>
            <TableCell className="font-medium">{device.id}</TableCell>
            <TableCell className="font-mono text-sm">{device.imei}</TableCell>
            <TableCell>{device.model}</TableCell>
            <TableCell className="font-mono text-sm">{device.sim_number}</TableCell>
            <TableCell>{device.customer_name || "-"}</TableCell>
            <TableCell>
              <span
                className={`rounded-full px-2 py-1 text-xs font-medium ${statusColors[device.status]}`}
              >
                {device.status}
              </span>
            </TableCell>
            <TableCell className={stickyActionsClassName}>
              <div className="flex justify-end gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Edit device ${device.id}`}
                  onClick={() => onEdit(device)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete device ${device.id}`}
                  onClick={() => onDelete(device)}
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
