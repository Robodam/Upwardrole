import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ur-emerald active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-ur-forest text-white hover:bg-ur-forest-hover shadow-[0_1px_2px_rgba(23,37,31,0.12)] dark:text-[#08130e] dark:font-semibold",
        secondary:
          "bg-ur-surface-muted text-ur-ink hover:opacity-90 border border-ur-border",
        outline:
          "border border-ur-border bg-ur-surface text-ur-ink hover:bg-ur-surface-muted hover:border-ur-emerald/40",
        ghost: "text-ur-ink hover:bg-ur-surface-muted",
        destructive: "bg-ur-rose text-white hover:opacity-90",
        emerald:
          "bg-ur-emerald text-white hover:opacity-95 shadow-[0_1px_2px_rgba(23,37,31,0.1)] dark:text-[#08130e] dark:font-semibold",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-6 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
