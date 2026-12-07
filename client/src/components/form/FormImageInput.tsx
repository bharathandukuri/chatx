import { useEffect, useMemo, useRef, useState } from "react";
import { Crop, ImageIcon, Trash2, Upload } from "lucide-react";
import FormBase, { type FormControlProps } from "@/components/form/FormBase";
import { Button } from "@/components/ui/button";
import { useFieldContext } from "@/components/form/hooks";
import { getFileUrl } from "@/lib/attachment-utils";
import { cn } from "@/lib/utils";
import { ImageCropDialog } from "./ImageCropDialog";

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
  showActionButtons?: boolean;
  hideLabel?: boolean;
  layout?: "stacked" | "responsive";
};

const sizeMap: Record<ImageSize, { container: string; icon: string }> = {
  sm: { container: "h-20 w-20", icon: "h-6 w-6" },
  md: { container: "h-28 w-28 sm:h-28 sm:w-28", icon: "h-7 w-7" },
  lg: { container: "h-36 w-36 sm:h-40 sm:w-40", icon: "h-10 w-10" },
  xl: { container: "h-44 w-44 sm:h-48 sm:w-48", icon: "h-12 w-12" },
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
  showActionButtons = false,
  hideLabel = false,
  layout = "stacked",
  ...props
}: FormImageInputProps) {
  const field = useFieldContext<File | string | null>();
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [lastOriginalSrc, setLastOriginalSrc] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { container: containerSize, icon: iconSize } = sizeMap[size];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        const result = reader.result as string;
        setLastOriginalSrc(result);
        setImageSrc(result);
        setIsEditorOpen(true);
      });
      reader.readAsDataURL(file);
      e.target.value = "";
    }
  };

  const handleCloseEditor = () => {
    setIsEditorOpen(false);
    setImageSrc(null);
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

  const handleOpenCropper = () => {
    if (lastOriginalSrc) {
      setImageSrc(lastOriginalSrc);
      setIsEditorOpen(true);
      return;
    }
    if (field.state.value instanceof File) {
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImageSrc(reader.result as string);
        setIsEditorOpen(true);
      });
      reader.readAsDataURL(field.state.value);
      return;
    }
    if (previewUrl) {
      setImageSrc(previewUrl);
      setIsEditorOpen(true);
    }
  };

  const handleRemove = () => {
    setLastOriginalSrc(null);
    field.handleChange(null);
  };

  const isResponsive = layout === "responsive";

  const content = (
    <div
      className={cn(
        "flex flex-col gap-3",
        isResponsive
          ? "items-center sm:flex-row sm:items-center sm:gap-5"
          : cn(
              align === "left" && "items-start",
              align === "center" && "items-center",
              align === "right" && "items-end"
            )
      )}
    >
      <div className={cn("group relative shrink-0", className)}>
        <button
          id={hideLabel ? field.name : undefined}
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label={previewUrl ? "Change profile photo" : "Upload profile photo"}
          className={cn(
            "relative flex items-center justify-center overflow-hidden border-2 border-dashed border-input-border bg-muted/40 transition-all outline-none",
            "cursor-pointer hover:border-primary hover:bg-muted/65 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 motion-reduce:transition-none",
            previewUrl && "border-solid border-[var(--bubble-sent-border)] bg-card",
            containerSize,
            circular ? "rounded-full" : "rounded-xl"
          )}
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Selected profile avatar preview"
              className="h-full w-full object-cover"
            />
          ) : placeholder ? (
            <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
              {placeholder}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-muted-foreground">
              <ImageIcon className={cn(iconSize, "opacity-60")} />
              <span className="text-[10px] font-medium tracking-wide uppercase opacity-75">
                Upload
              </span>
            </div>
          )}

          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-0 flex flex-col items-center justify-center gap-1.5",
              "bg-media-overlay-bg opacity-0 transition-opacity group-hover:opacity-100 motion-reduce:transition-none",
              circular ? "rounded-full" : "rounded-xl"
            )}
          >
            <Upload className="h-5 w-5 text-media-overlay-foreground" />
            <span className="text-[10px] font-semibold tracking-wide text-media-overlay-foreground uppercase">
              {previewUrl ? "Change" : "Upload"}
            </span>
          </div>
        </button>

        {previewUrl && !showActionButtons && (
          <button
            type="button"
            onClick={handleRemove}
            className={cn(
              "absolute -top-1.5 -right-1.5 z-10",
              "flex h-6 w-6 items-center justify-center rounded-full",
              "bg-destructive-solid text-destructive-solid-foreground shadow-md ring-2 ring-background",
              "transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-95 motion-reduce:transition-none"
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

      {(showActionButtons || showHelperText) && (
        <div
          className={cn(
            "flex flex-col gap-2",
            isResponsive ? "items-center sm:items-start" : "items-center"
          )}
        >
          {showActionButtons && (
            <div
              className={cn(
                "flex flex-wrap items-center gap-2",
                isResponsive ? "justify-center sm:justify-start" : "justify-center"
              )}
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 rounded-lg px-2.5 text-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                {previewUrl ? "Change" : "Upload photo"}
              </Button>

              {previewUrl && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleOpenCropper}
                    className="h-8 rounded-lg px-2.5 text-xs"
                  >
                    <Crop className="h-3.5 w-3.5" /> Crop
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={handleRemove}
                    className="h-8 rounded-lg px-2.5 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </>
              )}
            </div>
          )}

          {showHelperText && (
            <p
              className={cn(
                "text-xs text-muted-foreground",
                isResponsive ? "text-center sm:text-left" : "text-center"
              )}
            >
              {helperText ?? "Click to upload · JPG, PNG, WEBP"}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {hideLabel ? content : <FormBase {...props}>{content}</FormBase>}

      <ImageCropDialog
        open={isEditorOpen}
        imageSrc={imageSrc}
        aspect={aspect}
        circular={circular}
        onClose={handleCloseEditor}
        onApply={(file) => {
          field.handleChange(file);
          handleCloseEditor();
        }}
      />
    </>
  );
}

export default FormImageInput;
