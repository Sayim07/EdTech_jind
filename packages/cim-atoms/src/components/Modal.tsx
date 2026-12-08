import { PropsWithChildren } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import clsx from "clsx";

interface Props extends PropsWithChildren {
  title: string;
  description?: string;
  open: boolean;
  setOpen: (value: boolean) => void;
  className?: string;
}
function Modal({ open, description, title, children, setOpen, className = "" }: Props) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>

      <DialogContent className={clsx("sm:max-w-[425px]", className)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && (
          <DialogDescription>{description}</DialogDescription>
        )}
      </DialogHeader>
        <div>{children}</div>
      </DialogContent>
    </Dialog>)
}

export default Modal;
