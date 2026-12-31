import * as DialogPrimitive from "@radix-ui/react-dialog"
import { cva } from "class-variance-authority"
import type { VariantProps } from "class-variance-authority"
import { clsx } from "clsx"
import { X } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { twMerge } from "tailwind-merge"
import { isPresetAvatar } from "../../shared/avatars"
import type { Profile } from "../../shared/contracts"
import { PresetAvatarArt } from "./PresetAvatarArt"

const buttonVariants = cva("button", {
  variants: { variant: { default: "button-primary", outline: "button-outline", ghost: "button-ghost", danger: "button-danger" } },
  defaultVariants: { variant: "default" },
})

export function Button({ className, variant, type = "button", ...props }:
  ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button className={twMerge(clsx(buttonVariants({ variant }), className))} type={type} {...props} />
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={twMerge(clsx("input", className))} {...props} />
}

export function Dialog({ open, onOpenChange, title, description, children }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string; children: ReactNode
}) {
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay" />
      <DialogPrimitive.Content className="dialog-content">
        <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="muted">{description}</DialogPrimitive.Description>
        <DialogPrimitive.Close className="icon-button dialog-close" aria-label="Close"><X size={18} /></DialogPrimitive.Close>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
}

export type PlayerStatus = "Active" | "Idle" | "Offline"

export function Avatar({ player, status, className = "" }: {
  player: Pick<Profile, "name" | "avatar">; status?: PlayerStatus; className?: string
}) {
  const { avatar, name } = player
  const preset = isPresetAvatar(avatar)
  return <span className={clsx("avatar", preset ? "avatar-preset" : `avatar-${avatar}`, className)} data-avatar={avatar}>
    {preset ? <PresetAvatarArt id={avatar} /> : (
      <span className="avatar-initials" aria-hidden="true">
        {name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase()}
      </span>
    )}
    {status && <span className="avatar-status" data-status={status} role="img" aria-label={status} title={status} />}
  </span>
}

export function ErrorText({ children }: { children?: ReactNode }) {
  return children ? <p className="error-text" role="alert">{children}</p> : null
}
