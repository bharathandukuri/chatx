import { useEffect, useMemo, useRef, useState } from "react";
import { ImageIcon, Trash2, Upload } from "lucide-react";
import FormBase, { type FormControlProps } from "@/components/form/FormBase";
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
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { container: containerSize, icon: iconSize } = sizeMap[size];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setImageSrc(reader.result as string);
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
                "bg-destructive-solid text-destructive-solid-foreground shadow-md ring-2 ring-background",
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

        {showHelperText && (
          <p className="text-[11px] text-muted-foreground">
            {helperText ?? "Click to upload · JPG, PNG, WEBP"}
          </p>
        )}
      </div>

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
    </FormBase>
  );
}

export default FormImageInput;
