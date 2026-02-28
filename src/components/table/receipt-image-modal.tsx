"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { ZoomIn, ZoomOut, RotateCw, X } from "lucide-react"

interface ReceiptData {
  storeName?: string | null
  receiptNumber?: string | null
  amount?: number | string | null
  vatAmount?: number | string | null
  total?: number | string | null
  date?: string | null
  rawOcrText?: string | null
  items?: Array<{ name: string; qty: number; price: number }> | null
}

interface ReceiptImageModalProps {
  open: boolean
  onClose: () => void
  imageUrl: string | null
  receiptData?: ReceiptData | null
}

export function ReceiptImageModal({
  open,
  onClose,
  imageUrl,
  receiptData,
}: ReceiptImageModalProps) {
  const [zoom, setZoom] = React.useState(1)
  const [rotation, setRotation] = React.useState(0)

  React.useEffect(() => {
    if (open) {
      setZoom(1)
      setRotation(0)
    }
  }, [open])

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 4))
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.25))
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360)

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-full sm:rounded-lg p-0 overflow-hidden">
        <div className="flex flex-col h-full max-h-[95vh]">
          {/* Header */}
          <DialogHeader className="flex flex-row items-center justify-between px-4 py-3 border-b bg-background shrink-0">
            <DialogTitle className="text-base font-semibold">
              Receipt Image
            </DialogTitle>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomOut}
                title="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground min-w-[3rem] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomIn}
                title="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleRotate}
                title="Rotate"
              >
                <RotateCw className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          {/* Content area */}
          <div className="flex flex-1 min-h-0">
            {/* Image viewer */}
            <div className="flex-1 overflow-auto bg-muted/30 dark:bg-muted/10 flex items-center justify-center p-4">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Receipt"
                  className="max-w-none transition-transform duration-200"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: "center center",
                  }}
                  draggable={false}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-muted-foreground gap-2">
                  <X className="h-12 w-12" />
                  <p className="text-sm">No image available</p>
                </div>
              )}
            </div>

            {/* Parsed data sidebar */}
            {receiptData && (
              <div className="w-80 border-l bg-background overflow-y-auto shrink-0 p-4">
                <h3 className="text-sm font-semibold mb-3 text-foreground">
                  Parsed Receipt Data
                </h3>

                <div className="space-y-3">
                  {receiptData.storeName && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Store
                      </p>
                      <p className="text-sm font-medium">{receiptData.storeName}</p>
                    </div>
                  )}

                  {receiptData.receiptNumber && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Receipt #
                      </p>
                      <p className="text-sm font-medium">
                        {receiptData.receiptNumber}
                      </p>
                    </div>
                  )}

                  {receiptData.date && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Date
                      </p>
                      <p className="text-sm font-medium">{receiptData.date}</p>
                    </div>
                  )}

                  {receiptData.amount != null && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Amount
                      </p>
                      <p className="text-sm font-medium">
                        {Number(receiptData.amount).toFixed(2)} &#8381;
                      </p>
                    </div>
                  )}

                  {receiptData.vatAmount != null && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        VAT
                      </p>
                      <p className="text-sm font-medium">
                        {Number(receiptData.vatAmount).toFixed(2)} &#8381;
                      </p>
                    </div>
                  )}

                  {receiptData.total != null && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide">
                        Total
                      </p>
                      <p className="text-sm font-semibold text-primary">
                        {Number(receiptData.total).toFixed(2)} &#8381;
                      </p>
                    </div>
                  )}

                  {/* Items list */}
                  {receiptData.items && receiptData.items.length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                        Items
                      </p>
                      <div className="space-y-1">
                        {receiptData.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between text-xs border-b border-dashed border-muted-foreground/30 pb-1"
                          >
                            <span className="truncate mr-2">{item.name}</span>
                            <span className="text-muted-foreground whitespace-nowrap">
                              {item.qty} x {item.price.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Raw OCR text */}
                  {receiptData.rawOcrText && (
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                        Raw OCR Text
                      </p>
                      <pre className="text-xs bg-muted/50 dark:bg-muted/20 p-2 rounded whitespace-pre-wrap max-h-40 overflow-y-auto font-mono">
                        {receiptData.rawOcrText}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
