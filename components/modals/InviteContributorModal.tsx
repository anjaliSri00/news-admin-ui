"use client";

import { DesignerPayload } from "@/helper/designers";
import React, { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Upload, Loader2, AlertTriangle } from "lucide-react";

const UPLOAD_API = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/common/upload-image`;

interface InviteContributorModalProps {
  isOpen: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onInvite: (designer: DesignerPayload) => Promise<void> | void;
}

/* ───────────────────────── ImageField (URL + Upload) ───────────────────────── */
interface ImageFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => void;
  isUploading: boolean;
  error?: string;
  previewClassName?: string;
}

const ImageField: React.FC<ImageFieldProps> = ({
  label,
  value,
  onChange,
  onUpload,
  isUploading,
  error,
  previewClassName = "w-24 h-24 rounded-md",
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (file) onUpload(file);
  };

  return (
    <div>
      <label className="block font-sans text-[12px] font-semibold uppercase tracking-wider text-[#5e5e5c] mb-1">
        {label}
      </label>

      <div className="flex gap-2">
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          readOnly={isUploading}
          className="flex-1 px-3.5 py-2 bg-[#F9F8F6] border border-[#E2DFD8] font-sans text-[14px] text-[#1c1b1b] focus:outline-none focus:border-[#0b1f3a]"
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png, image/jpeg, image/jpg, image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="px-3 py-2 border border-[#E2DFD8] bg-white hover:bg-gray-50 flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Upload className="w-4 h-4" />
          )}
          <span className="text-xs font-medium">
            {isUploading ? "Uploading..." : "Upload"}
          </span>
        </button>
      </div>

      <p className="text-[10px] text-gray-400 mt-1">
        Max 1MB • JPG, PNG, WEBP (HEIC/HEIF not supported)
      </p>

      {error && (
        <p className="text-red-500 text-[11px] mt-1 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          {error}
        </p>
      )}

      {value && (
        <div
          className={`mt-2 bg-gray-100 border border-[#E2DFD8] overflow-hidden ${previewClassName}`}
        >
          <img
            src={value}
            alt={label}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.opacity = "0.3";
            }}
          />
        </div>
      )}
    </div>
  );
};

/* ───────────────────────── InviteContributorModal ───────────────────────── */
export const InviteContributorModal: React.FC<InviteContributorModalProps> = ({
  isOpen,
  isSubmitting = false,
  onClose,
  onInvite,
}) => {
  const { data: session } = useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [featuredImageUrl, setFeaturedImageUrl] = useState("");
  const [readTime, setReadTime] = useState("");
  const [layoutType, setLayoutType] = useState("");
  const [error, setError] = useState("");

  // Upload state
  const [uploadingField, setUploadingField] = useState<
    "avatar_url" | "featured_image_url" | null
  >(null);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  // Clear upload errors when modal closes
  useEffect(() => {
    if (!isOpen) {
      setUploadErrors({});
      setUploadingField(null);
    }
  }, [isOpen]);

  /* ───── Upload handler ───── */
  const handleImageUpload = async (
    field: "avatar_url" | "featured_image_url",
    file: File
  ) => {
    // 1MB limit
    if (file.size > 1024 * 1024) {
      setUploadErrors((prev) => ({
        ...prev,
        [field]: "Image exceeds the 1MB size limit.",
      }));
      return;
    }

    const lower = file.name.toLowerCase();
    if (lower.endsWith(".heic") || lower.endsWith(".heif")) {
      setUploadErrors((prev) => ({
        ...prev,
        [field]: "HEIC/HEIF format is not supported. Please use JPG or PNG.",
      }));
      return;
    }

    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });

    setUploadingField(field);

    const formData = new FormData();
    formData.append("image", file);
    formData.append("type", "design_tech_image");

    try {
      const res = await fetch(UPLOAD_API, {
        method: "POST",
        headers: {
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "",
        },
        body: formData,
      });

      const data = await res.json();

      if (data?.meta?.status === 200 && data?.data?.image_url?.url) {
        const url: string = data.data.image_url.url;
        if (field === "avatar_url") setAvatarUrl(url);
        else setFeaturedImageUrl(url);
      } else {
        setUploadErrors((prev) => ({
          ...prev,
          [field]: data?.meta?.message || "Failed to upload image.",
        }));
      }
    } catch (err: any) {
      console.error("Upload failed:", err);
      setUploadErrors((prev) => ({
        ...prev,
        [field]: err?.message || "Something went wrong.",
      }));
    } finally {
      setUploadingField(null);
    }
  };

  if (!isOpen) return null;

  const isAnyUploading = uploadingField !== null;
  const isFormBusy = isSubmitting || isAnyUploading;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Designer name is required.");
      return;
    }

    const payload: DesignerPayload = {
      name: name.trim(),
      ...(email.trim() && { email: email.trim() }),
      ...(excerpt.trim() && { excerpt: excerpt.trim() }),
      ...(bio.trim() && { bio: bio.trim() }),
      ...(city.trim() && { city: city.trim() }),
      ...(country.trim() && { country: country.trim() }),
      ...(specialization.trim() && {
        specialization: specialization.trim(),
      }),
      ...(portfolioUrl.trim() && {
        portfolio_url: portfolioUrl.trim(),
      }),
      ...(avatarUrl.trim() && { avatar_url: avatarUrl.trim() }),
      ...(featuredImageUrl.trim() && {
        featured_image_url: featuredImageUrl.trim(),
      }),
      ...(readTime.trim() && { read_time: readTime.trim() }),
      ...(layoutType.trim() && { layout_type: layoutType.trim() }),
    };

    try {
      await onInvite(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create designer."
      );
    }
  };

  const inputClass =
    "w-full px-3.5 py-2 bg-[#F9F8F6] border border-[#E2DFD8] font-sans text-[14px] text-[#1c1b1b] focus:outline-none focus:border-[#0b1f3a]";

  const labelClass =
    "block font-sans text-[12px] font-semibold uppercase tracking-wider text-[#5e5e5c] mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white border border-[#E2DFD8] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
        <div className="flex items-start justify-between pb-4 border-b border-[#E2DFD8]">
          <div>
            <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C3F2E]">
              Designer Management
            </span>
            <h3 className="font-serif text-[22px] text-[#000615] mt-1">
              Add Designer
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isFormBusy}
            className="text-[#5e5e5c] hover:text-[#000615] text-[22px] leading-none cursor-pointer disabled:opacity-50"
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-6 space-y-4">
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter designer name"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Specialization</label>
            <input
              type="text"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              placeholder="Enter specialization"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Enter city"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Enter country"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Excerpt</label>
            <textarea
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Short designer introduction"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Biography</label>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Enter designer biography"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Portfolio URL</label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>

          {/* Avatar: URL + Upload */}
          <ImageField
            label="Avatar Image"
            value={avatarUrl}
            onChange={setAvatarUrl}
            onUpload={(file) => handleImageUpload("avatar_url", file)}
            isUploading={uploadingField === "avatar_url"}
            error={uploadErrors.avatar_url}
            previewClassName="w-16 h-16 rounded-full"
          />

          {/* Featured: URL + Upload */}
          <ImageField
            label="Featured Image"
            value={featuredImageUrl}
            onChange={setFeaturedImageUrl}
            onUpload={(file) => handleImageUpload("featured_image_url", file)}
            isUploading={uploadingField === "featured_image_url"}
            error={uploadErrors.featured_image_url}
            previewClassName="w-32 h-20 rounded-md"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Read Time</label>
              <input
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="Enter read time"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Layout Type</label>
              <input
                type="text"
                value={layoutType}
                onChange={(e) => setLayoutType(e.target.value)}
                placeholder="Enter layout type"
                className={inputClass}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-[#E2DFD8] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isFormBusy}
              className="px-4 py-2 border border-[#E2DFD8] font-sans text-[13px] text-[#5e5e5c] hover:text-[#000615] disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isFormBusy}
              className="px-5 py-2.5 bg-[#0b1f3a] text-white font-sans text-[13px] uppercase tracking-wider font-semibold hover:bg-[#8C3F2E] disabled:opacity-50"
            >
              {isSubmitting
                ? "Saving..."
                : isAnyUploading
                ? "Uploading..."
                : "Create Designer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};