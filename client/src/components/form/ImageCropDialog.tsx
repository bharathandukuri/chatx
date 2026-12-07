import { useCallback, useState } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { Check, RotateCw, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import getCroppedImg from "@/utils/image-crop";

type ImageCropDialogProps = {
  open: boolean;
  imageSrc: string | null;
  aspect: number;
  circular: boolean;
  onClose: () => void;
  onApply: (file: File) => void;
};

export function ImageCropDialog({
  open,
  imageSrc,
  aspect,
  circular,
  onClose,
  onApply,
}: ImageCropDialogProps) {
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const resetControls = () => {
    setRotation(0);
    setZoom(1);
    setCrop({ x: 0, y: 0 });
    setCroppedAreaPixels(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetControls();
      onClose();
    }
  };

  const onCropComplete = useCallback((_area: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleSave = async () => {
    try {
      if (imageSrc && croppedAreaPixels) {
        const croppedBlob = await getCroppedImg(
          imageSrc,
          croppedAreaPixels,
          rotation
        );
        if (croppedBlob) {
          const file = new File([croppedBlob], "avatar.jpg", {
            type: "image/jpeg",
          });
          resetControls();
          onApply(file);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0 sm:rounded-2xl">
        <DialogHeader className="border-b p-5">
          <DialogTitle className="text-base">Crop &amp; Edit Image</DialogTitle>
          <DialogDescription className="sr-only">
            Adjust crop area, zoom, and rotation before applying your image.
          </DialogDescription>
        </DialogHeader>

        <div className="relative h-96 w-full bg-lightbox-scrim">
          {imageSrc && (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={aspect}
              cropShape={circular ? "round" : "rect"}
              showGrid
              onCropChange={setCrop}
              onRotationChange={setRotation}
              onCropComplete={onCropComplete}
              onZoomChange={setZoom}
            />
          )}
        </div>

        <div className="space-y-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <ZoomIn className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="range"
              value={zoom}
              min={1}
              max={3}
              step={0.05}
              aria-label="Zoom"
              onChange={(e) => setZoom(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
            />
            <span className="min-w-[2.5rem] text-right text-xs font-medium text-muted-foreground tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-3">
            <RotateCw className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              type="range"
              value={rotation}
              min={0}
              max={360}
              step={1}
              aria-label="Rotation"
              onChange={(e) => setRotation(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-primary"
            />
            <span className="min-w-[2.5rem] text-right text-xs font-medium text-muted-foreground tabular-nums">
              {rotation}°
            </span>
          </div>
        </div>

        <DialogFooter className="border-t bg-muted/20 px-6 py-4">
          <div className="flex w-full justify-between gap-3 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              className="flex-1 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              className="flex-1 gap-2 sm:flex-none"
            >
              <Check className="h-4 w-4" />
              Apply
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
