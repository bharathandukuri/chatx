import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { useFieldContext } from "@/components/form/hooks";
import FormBase, { type FormControlProps } from "@/components/form/FormBase";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import getCroppedImg from "@/utils/image-crop";
import {
  RotateCw,
  ZoomIn,
  Trash2,
  Check,
  Upload,
  ImageIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getFileUrl } from "@/lib/attachment-utils";

type ImageSize = "sm" | "md" | "lg" | "xl";

type FormImageInputProps = FormControlProps & {
  aspect?: number;
  circular?: boolean;
  className?: string;
  align?: "left" | "center" | "right";
  size?: ImageSize;
  placeholder?: React.ReactNode;
  showHelperText?: boolean;
  helperText?: string;
};

const sizeMap: Record<ImageSize, { container: string; icon: string }> = {
  sm: { container: "h-20 w-20", icon: "h-6 w-6" },
  md: { container: "h-32 w-32", icon: "h-8 w-8" },
  lg: { container: "h-40 w-40", icon: "h-10 w-10" },
  xl: { container: "h-48 w-48", icon: "h-12 w-12" },
};

function FormImageInput({
  aspect = 1,
  circular = false,
  align = "left",
  className,
  size = "md",
  placeholder,
  showHelperText = false,
  helperText,
  ...props
}: FormImageInputProps) {
  const field = useFieldContext<File | string | null>();
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const { container: containerSize, icon: iconSize } = sizeMap[size];

  const onCropComplete = useCallback((_area: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImageSrc(reader.result as string);
        setIsEditorOpen(true);
      });
      reader.readAsDataURL(file);
      // Reset input so the same file can be re-selected
      e.target.value = "";
    }
  };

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
          field.handleChange(file);
          setIsEditorOpen(false);
          setImageSrc(null);
          setRotation(0);
          setZoom(1);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDialogClose = (open: boolean) => {
    if (!open) {
      setIsEditorOpen(false);
      setImageSrc(null);
      setRotation(0);
      setZoom(1);
      setCrop({ x: 0, y: 0 });
    }
  };

  const fileUrl = useMemo(() => {
    if (field.state.value instanceof File) {
      return URL.createObjectURL(field.state.value);
    }
    return null;
  }, [field.state.value]);

  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  const previewUrl =
    field.state.value instanceof File
      ? fileUrl
      : typeof field.state.value === "string"
        ? (getFileUrl(field.state.value) ?? null)
        : null;

  return (
    <FormBase {...props}>
      <div
        className={cn(
          "flex flex-col gap-2",
          align === "left" && "items-start",
          align === "center" && "items-center",
          align === "right" && "items-end"
        )}
      >
        <div className={cn("group relative", className)}>
          {/* Main image container */}
          <div
            className={cn(
              "relative flex items-center justify-center overflow-hidden border-2 border-dashed bg-muted/50 transition-all",
              "cursor-pointer hover:border-primary/60 hover:bg-muted/70",
              containerSize,
              circular ? "rounded-full" : "rounded-xl"
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Preview"
                className="h-full w-full object-cover"
              />
            ) : placeholder ? (
              <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                {placeholder}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
                <ImageIcon className={cn(iconSize, "opacity-40")} />
                <span className="text-[10px] font-medium tracking-wide uppercase opacity-60">
                  Upload
                </span>
              </div>
            )}

            {/* Hover overlay */}
            <div
              className={cn(
                "absolute inset-0 flex flex-col items-center justify-center gap-1.5",
                "bg-black/50 opacity-0 transition-opacity group-hover:opacity-100",
                circular ? "rounded-full" : "rounded-xl"
              )}
            >
              <Upload className="h-5 w-5 text-white" />
              <span className="text-[10px] font-semibold tracking-wide text-white uppercase">
                {previewUrl ? "Change" : "Upload"}
              </span>
            </div>
          </div>

          {/* Remove button — shown when there's a preview */}
          {previewUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                field.handleChange(null);
              }}
              className={cn(
                "absolute -top-1.5 -right-1.5 z-10",
                "flex h-6 w-6 items-center justify-center rounded-full",
                "text-destructive-foreground bg-destructive shadow-md",
                "transition-transform hover:scale-110 active:scale-95"
              )}
              aria-label="Remove image"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}

          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
          />
        </div>

        {/* Helper text */}
        {showHelperText && (
          <p className="text-[11px] text-muted-foreground">
            {helperText ?? "Click to upload · JPG, PNG, WEBP"}
          </p>
        )}
      </div>

      {/* Crop Editor Dialog */}
      <Dialog open={isEditorOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl overflow-hidden p-0 sm:rounded-2xl">
          <DialogHeader className="border-b p-5">
            <DialogTitle className="text-base">Crop & Edit Image</DialogTitle>
          </DialogHeader>

          <div className="relative h-96 w-full bg-zinc-950">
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
                onClick={() => handleDialogClose(false)}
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
    </FormBase>
  );
}

export default FormImageInput;
