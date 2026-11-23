"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Edit,
  Trash2,
  AlertTriangle,
  Loader2,
  EyeOff,
  Eye,
  Upload,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import fetchApiResponse from "../../helper/api_data_store";
import { EditorialPayload } from "../../types/editorial";

const EDITORIALS_API = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/editorials`;
const UPLOAD_API = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/common/upload-image`;

const ALLOWED_CATEGORIES = ["opinion", "perspective", "interview", "analysis"];

interface EditorialsManagerProps {
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
}

const emptyDraft: EditorialPayload = {
  title: "",
  excerpt: "",
  content: "",
  opinion: "",
  category: ["opinion"],
  editor: "",
  column_name: "The Editor's Column",
  featured_image_url: "",
  layout_type: "featured",
  status: "draft",
  is_active: true,
  is_featured: false,
  read_time: null,
};

function getChangedFields<T extends Record<string, any>>(
  original: T,
  updated: T
): Partial<T> {
  const diff: Partial<T> = {};
  (Object.keys(updated) as Array<keyof T>).forEach((key) => {
    if (JSON.stringify(original[key]) !== JSON.stringify(updated[key])) {
      diff[key] = updated[key];
    }
  });
  return diff;
}

function cleanPayload<T extends Record<string, any>>(obj: T): Partial<T> {
  const cleaned: Partial<T> = {};
  Object.keys(obj).forEach((key) => {
    const value = obj[key as keyof T];
    if (
      value !== "" &&
      value !== null &&
      value !== undefined &&
      !(Array.isArray(value) && value.length === 0)
    ) {
      cleaned[key as keyof T] = value;
    }
  });
  return cleaned;
}

export const EditorialsManager: React.FC<EditorialsManagerProps> = ({
  isModalOpen,
  setIsModalOpen,
}) => {
  const { data: session } = useSession();

  const [items, setItems] = useState<EditorialPayload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditorialPayload>(emptyDraft);
  const [selectedCategory, setSelectedCategory] = useState("opinion");
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);

  // ---- Image upload state ----
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isModalOpen && !editingId) {
      setDraft({ ...emptyDraft });
      setSelectedCategory("opinion");
      setUploadError("");
    }
  }, [isModalOpen, editingId]);

  const fetchItems = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApiResponse<{ editorials: EditorialPayload[] }>(
        EDITORIALS_API,
        {
          headers: {
            "Access-Token": session?.accessToken || "",
            "Refresh-Token": session?.refreshToken || "",
          },
        }
      );
      if (res.meta?.status === 200 && res.data?.editorials) {
        setItems(res.data.editorials);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load editorials");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [session]);

  const handleOpenEdit = (item: EditorialPayload) => {
    setEditingId(item.id!);
    setDraft({ ...item });
    setSelectedCategory(item.category?.[0] || "opinion");
    setUploadError("");
    setIsModalOpen(true);
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setDraft(emptyDraft);
    setUploadError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // ---- IMAGE UPLOAD ----
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];

    if (file.size > 1024 * 1024) {
      setUploadError("Image exceeds the 1MB size limit.");
      return;
    }

    if (
      file.name.toLowerCase().endsWith(".heic") ||
      file.name.toLowerCase().endsWith(".heif")
    ) {
      setUploadError(
        "HEIC/HEIF format is not supported. Please use JPG or PNG."
      );
      return;
    }

    setUploadError("");
    setIsUploadingImage(true);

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
        const uploadedUrl = data.data.image_url.url;
        setDraft((prev) => ({ ...prev, featured_image_url: uploadedUrl }));
      } else {
        setUploadError(data?.meta?.message || "Failed to upload image.");
      }
    } catch (err: any) {
      console.error("Upload failed:", err);
      setUploadError(err.message || "Something went wrong.");
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title) return toast.error("Title is required");

    setIsSubmitting(true);
    const payload: EditorialPayload = {
      ...draft,
      category: [selectedCategory],
    };

    try {
      let url = EDITORIALS_API;
      let method = "POST";
      let dataToSend: any = cleanPayload(payload);

      if (editingId) {
        url = `${EDITORIALS_API}/${editingId}`;
        method = "PUT";
        const original = items.find((i) => i.id === editingId);
        if (original) {
          const changed = getChangedFields(original, payload);
          if (Object.keys(changed).length === 0) {
            toast.info("No changes made.");
            handleCancel();
            return;
          }
          dataToSend = cleanPayload(changed);
        }
      }

      const res = await fetchApiResponse(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "",
        },
        body: JSON.stringify(dataToSend),
      });

      if (res.meta?.status === 200 || res.meta?.status === 201) {
        toast.success(editingId ? "Editorial updated" : "Editorial created");
        handleCancel();
        fetchItems();
      } else {
        toast.error(res.meta?.message || "Validation error");
      }
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "published" ? "draft" : "published";
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, status: newStatus as any } : i
      )
    );
    try {
      await fetchApiResponse(`${EDITORIALS_API}/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "",
        },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch {
      fetchItems();
    }
  };

  const confirmDelete = async () => {
    if (!deleteItemId) return;
    setItems((prev) => prev.filter((i) => i.id !== deleteItemId));
    try {
      await fetchApiResponse(`${EDITORIALS_API}/${deleteItemId}`, {
        method: "DELETE",
        headers: {
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "",
        },
      });
      toast.success("Deleted successfully");
    } catch {
      fetchItems();
    }
    setDeleteItemId(null);
  };

  if (isLoading)
    return (
      <div className="p-20 flex justify-center">
        <Loader2 className="animate-spin w-8 h-8 text-primary" />
      </div>
    );

  return (
    <div className="w-full flex flex-col bg-[#fcf9f8] h-auto">
      {/* LIST */}
      <div className="px-6 mx-auto w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col group relative hover:shadow-xl transition-all"
            >
              <div className="aspect-[4/3] w-full bg-gray-100 overflow-hidden relative">
                {item.featured_image_url ? (
                  <img
                    src={item.featured_image_url}
                    alt=""
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
                    No Image
                  </div>
                )}
                <div className="absolute top-3 left-3 flex gap-1">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-1 rounded backdrop-blur-md ${
                      item.status === "published"
                        ? "bg-green-600/90 text-white"
                        : "bg-gray-800/90 text-white"
                    }`}
                  >
                    {item.status}
                  </span>
                  {item.layout_type === "featured" && (
                    <span className="text-[10px] font-bold uppercase px-2 py-1 rounded backdrop-blur-md bg-blue-600/90 text-white">
                      Featured
                    </span>
                  )}
                </div>
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                  <button
                    onClick={() => handleOpenEdit(item)}
                    className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-blue-50 hover:text-blue-600"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteItemId(item.id!)}
                    className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggleStatus(item.id!, item.status)}
                    className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-gray-100 hover:text-primary"
                  >
                    {item.status === "published" ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <span className="text-[10px] uppercase tracking-[0.15em] text-[#3B6BB0] font-bold mb-1.5">
                  {item.column_name || item.category?.[0] || "Editorial"}
                </span>
                <h3 className="font-serif text-[18px] text-gray-900 leading-snug mb-2 line-clamp-2">
                  {item.title}
                </h3>
                <p className="text-[12px] text-gray-500 line-clamp-2 mt-auto">
                  {item.excerpt}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DELETE MODAL */}
      {deleteItemId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-xl mb-2">Delete Editorial?</h3>
            <div className="flex justify-center gap-3 mt-6">
              <button
                onClick={() => setDeleteItemId(null)}
                className="px-4 py-2 border rounded-md"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-md"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE/EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b bg-gray-50">
              <h2 className="font-serif text-2xl">
                {editingId ? "Edit" : "Create"} Editorial
              </h2>
              <button onClick={handleCancel}>✕</button>
            </div>

            <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
              {/* LEFT: FORM */}
              <form
                id="editorial-form"
                onSubmit={handleSubmit}
                className="w-full lg:w-1/2 p-6 overflow-y-auto space-y-4 border-r"
              >
                <div>
                  <label className="text-xs font-semibold">Title *</label>
                  <input
                    required
                    value={draft.title}
                    onChange={(e) =>
                      setDraft({ ...draft, title: e.target.value })
                    }
                    className="w-full border p-2 rounded"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Category</label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full border p-2 rounded capitalize"
                    >
                      {ALLOWED_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Column Name</label>
                    <input
                      value={draft.column_name || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, column_name: e.target.value })
                      }
                      className="w-full border p-2 rounded"
                      placeholder="e.g. The Editor's Column"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Layout Type</label>
                    <select
                      value={draft.layout_type}
                      onChange={(e) =>
                        setDraft({ ...draft, layout_type: e.target.value })
                      }
                      className="w-full border p-2 rounded"
                    >
                      <option value="featured">Featured (Large)</option>
                      <option value="card">Standard Card (Grid)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Status</label>
                    <select
                      value={draft.status}
                      onChange={(e) =>
                        setDraft({ ...draft, status: e.target.value as any })
                      }
                      className="w-full border p-2 rounded"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Editor Name</label>
                    <input
                      value={draft.editor || ""}
                      onChange={(e) =>
                        setDraft({ ...draft, editor: e.target.value })
                      }
                      className="w-full border p-2 rounded"
                      placeholder="e.g. Isabel Hart"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">
                      Read Time (mins)
                    </label>
                    <input
                      type="number"
                      value={draft.read_time || 5}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          read_time: Number(e.target.value),
                        })
                      }
                      className="w-full border p-2 rounded"
                    />
                  </div>
                </div>

                {/* 👇 IMAGE: URL + UPLOAD (Optional) 👇 */}
                <div>
                  <label className="text-xs font-semibold block mb-1">
                    Featured Image (Optional)
                  </label>

                  <div className="flex gap-2">
                    <input
                      value={draft.featured_image_url || ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featured_image_url: e.target.value,
                        })
                      }
                      placeholder="Paste image URL or click Upload"
                      className="flex-1 border p-2 rounded"
                      readOnly={isUploadingImage}
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="px-3 py-2 border rounded flex items-center gap-1.5 bg-gray-50 hover:bg-gray-100 disabled:opacity-60 whitespace-nowrap"
                    >
                      {isUploadingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span className="text-xs font-medium">
                        {isUploadingImage ? "Uploading..." : "Upload"}
                      </span>
                    </button>
                  </div>

                  <p className="text-[10px] text-gray-400 mt-1">
                    Max 1MB • JPG, PNG, WEBP (HEIC/HEIF not supported)
                  </p>

                  {uploadError && (
                    <p className="text-red-500 text-[11px] mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      {uploadError}
                    </p>
                  )}

                  {draft.featured_image_url && (
                    <div className="relative mt-2 w-full h-32 bg-gray-100 border rounded overflow-hidden group/img">
                      <img
                        src={draft.featured_image_url}
                        alt="Preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.opacity =
                            "0.3";
                        }}
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 bg-white text-black text-[11px] font-bold uppercase rounded"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              featured_image_url: "",
                            }))
                          }
                          className="px-3 py-1.5 bg-red-600 text-white text-[11px] font-bold uppercase rounded"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold">Excerpt</label>
                  <textarea
                    value={draft.excerpt}
                    onChange={(e) =>
                      setDraft({ ...draft, excerpt: e.target.value })
                    }
                    rows={3}
                    className="w-full border p-2 rounded"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="is_featured"
                    checked={draft.is_featured}
                    onChange={(e) =>
                      setDraft({ ...draft, is_featured: e.target.checked })
                    }
                    className="w-4 h-4 cursor-pointer"
                  />
                  <label
                    htmlFor="is_featured"
                    className="text-sm font-bold text-gray-700 cursor-pointer"
                  >
                    Show as Featured
                  </label>
                </div>
              </form>

              {/* RIGHT: EXACT SCREENSHOT PREVIEW */}
              <div className="w-full lg:w-1/2 bg-[#F3F8FF] p-6 overflow-y-auto hidden lg:block border-l border-gray-200">
                <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400 block mb-4">
                  Live Website Preview (Left Section)
                </span>

                <div className="bg-white p-6 shadow-sm border border-gray-200">
                  {draft.layout_type === "featured" && (
                    <div className="pb-6 mb-6 border-b border-gray-200">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-[#3B6BB0] mb-2">
                        {draft.column_name || "THE EDITOR'S COLUMN"}
                      </div>
                      <h3 className="font-serif text-2xl text-[#000615] leading-tight mb-3">
                        {draft.title ||
                          "We don't need more iconic buildings. We need better everyday spaces."}
                      </h3>
                      <p className="text-sm text-gray-600 leading-relaxed mb-4">
                        {draft.excerpt ||
                          "The real measure of a project is not its photograph, but the life it makes possible."}
                      </p>
                      <div className="text-[11px] text-gray-400">
                        {draft.editor || "Isabel Hart"} · 14 Oct 2026 ·{" "}
                        {draft.read_time || 5} min read
                      </div>
                    </div>
                  )}

                  {draft.layout_type === "card" && (
                    <div className="grid grid-cols-2 gap-4 border-t border-gray-200 pt-4">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#3B6BB0] mb-1">
                          {selectedCategory} / PRACTICE
                        </div>
                        <h4 className="font-serif text-lg text-[#000615] leading-tight mb-2">
                          {draft.title ||
                            "The hidden cost of designing for the feed"}
                        </h4>
                        <div className="text-[11px] text-gray-400">
                          {draft.editor || "Dr. Mira Sen"} · 13 Oct 2026 ·{" "}
                          {draft.read_time || 5} min
                        </div>
                      </div>

                      <div className="opacity-30">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#3B6BB0] mb-1">
                          PERSPECTIVE / CITIES
                        </div>
                        <h4 className="font-serif text-lg text-[#000615] leading-tight mb-2">
                          Who gets to feel at home in the city?
                        </h4>
                        <div className="text-[11px] text-gray-400">
                          Daniel Adebayo · 12 Oct 2026 · 6 min
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={handleCancel} className="px-5 py-2 border rounded">
                Cancel
              </button>
              <button
                type="submit"
                form="editorial-form"
                disabled={isSubmitting || isUploadingImage}
                className="px-5 py-2 bg-primary-container text-white rounded disabled:opacity-60"
              >
                {isSubmitting
                  ? "Saving..."
                  : isUploadingImage
                  ? "Uploading..."
                  : "Save Editorial"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};