"use client";

import React, { useState, useEffect } from "react";
import { Edit, Trash2, AlertTriangle, Loader2, EyeOff, Eye } from "lucide-react";
import { useSession } from "next-auth/react";
import { toast } from "react-toastify";
import fetchApiResponse from "../../helper/api_data_store";
import { ShowroomPayload } from "../../types/editorial";

const SHOWROOMS_API = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/showrooms`;

interface ShowroomsManagerProps {
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
}

const emptyDraft: ShowroomPayload = {
  title: "",
  excerpt: "",
  content: "",
  category: ["showroom"],
  brand: "",
  address: "",
  city: "",
  country: "",
  contact_phone: "",
  contact_email: "",
  website_url: "",
  featured_image_url: "",
  layout_type: "featured",
  status: "draft",
  is_active: true,
  is_featured: false,
  read_time: 5,
};

function getChangedFields<T extends Record<string, any>>(original: T, updated: T): Partial<T> {
  const diff: Partial<T> = {};
  (Object.keys(updated) as Array<keyof T>).forEach((key) => {
    if (JSON.stringify(original[key]) !== JSON.stringify(updated[key])) {
      diff[key] = updated[key];
    }
  });
  return diff;
}

export const ShowroomsManager: React.FC<ShowroomsManagerProps> = ({ isModalOpen, setIsModalOpen }) => {
  const { data: session } = useSession();

  const [items, setItems] = useState<ShowroomPayload[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ShowroomPayload>(emptyDraft);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);

  useEffect(() => {
    if (isModalOpen && !editingId) {
      setDraft({ ...emptyDraft });
    }
  }, [isModalOpen, editingId]);

  const fetchItems = async () => {
    setIsLoading(true);
    try {
      const res = await fetchApiResponse<{ showrooms: ShowroomPayload[] }>
      ( 
        SHOWROOMS_API, {
        headers: {
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "",
        },
      });
      if (res.meta?.status === 200 && res.data?.showrooms) {
        setItems(res.data.showrooms);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load showrooms");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [session]);

  const handleOpenEdit = (item: ShowroomPayload) => {
    setEditingId(item.id!);
    setDraft({ ...item });
    setIsModalOpen(true);
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setDraft(emptyDraft);
  };

  // Clean payload: remove empty strings, null, undefined, and empty arrays
function cleanPayload<T extends Record<string, any>>(obj: T): Partial<T> {
  const cleaned: Partial<T> = {};

  Object.keys(obj).forEach((key) => {
    const value = obj[key as keyof T];

    // Skip empty values
    if (
      value === "" || 
      value === null || 
      value === undefined || 
      (Array.isArray(value) && value.length === 0)
    ) {
      return;
    }

    // Handle nested objects (like 'seo', 'extra')
    if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
      const nestedCleaned = cleanPayload(value);
      if (Object.keys(nestedCleaned).length > 0) {
        cleaned[key as keyof T] = nestedCleaned as any;
      }
      return;
    }

    cleaned[key as keyof T] = value;
  });

  return cleaned;
}

const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!draft.title || !draft.featured_image_url) {
    return toast.error("Title & Featured Image are required");
  }

  setIsSubmitting(true);
  
  // 1. Base payload banao
  const rawPayload: ShowroomPayload = { ...draft };

  try {
    let url = SHOWROOMS_API;
    let method = "POST";
    
    // 2. CREATE ke liye cleanPayload lagao (taaki khali fields na jayein)
    let dataToSend: any = cleanPayload(rawPayload); 

    if (editingId) {
      url = `${SHOWROOMS_API}/${editingId}`;
      method = "PUT";
      
      const original = items.find((i) => i.id === editingId);
      if (original) {
        // 3. UPDATE ke liye sirf changed fields nikalo
        const changed = getChangedFields(original, rawPayload);
        
        if (Object.keys(changed).length === 0) {
          toast.info("No changes made.");
          handleCancel();
          return;
        }
        
        // 4. Changed fields ko bhi clean karo (taaki agar user ne koi field khali ki hai to handle ho sake)
        dataToSend = cleanPayload(changed); 
      }
    }

    const res = await fetchApiResponse(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        "Access-Token": session?.accessToken || "",
        "Refresh-Token":session?.refreshToken || ""
       },
      body: JSON.stringify(dataToSend),
    });

    if (res.meta?.status === 200 || res.meta?.status === 201) {
      toast.success(editingId ? "Showroom updated" : "Showroom created");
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
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: newStatus as any } : i)));
    try {
      await fetchApiResponse(`${SHOWROOMS_API}/${id}/status`, {
        method: "PATCH",
        headers: { 
        "Content-Type": "application/json",
        "Access-Token": session?.accessToken || "",
        "Refresh-Token":session?.refreshToken || ""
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
      await fetchApiResponse(`${SHOWROOMS_API}/${deleteItemId}`, {
        method: "DELETE",
        headers: { 
        "Access-Token": session?.accessToken || "",
        "Refresh-Token":session?.refreshToken || ""
         },
      });
      toast.success("Deleted successfully");
    } catch {
      fetchItems();
    }
    setDeleteItemId(null);
  };

  if (isLoading) return <div className="p-20 flex justify-center"><Loader2 className="animate-spin w-8 h-8 text-primary" /></div>;

  return (
    <div className="w-full flex flex-col bg-[#fcf9f8] h-auto">
      {/* LIST */}
      <div className="px-6 mx-auto w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item) => (
            <div key={item.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden flex flex-col group relative hover:shadow-xl transition-all">
              <div className="aspect-4/3 w-full bg-gray-100 overflow-hidden relative">
                {item.featured_image_url && (
                  <img src={item.featured_image_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                )}
                <div className="absolute top-3 left-3 flex gap-1">
                  <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded backdrop-blur-md ${item.status === "published" ? "bg-green-600/90 text-white" : "bg-gray-800/90 text-white"}`}>
                    {item.status}
                  </span>
                  {item.is_featured && (
                    <span className="text-[10px] font-bold uppercase px-2 py-1 rounded backdrop-blur-md bg-blue-600/90 text-white">
                      Featured
                    </span>
                  )}
                </div>
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                  <button onClick={() => handleOpenEdit(item)} className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-blue-50 hover:text-blue-600"><Edit className="w-4 h-4" /></button>
                  <button onClick={() => setDeleteItemId(item.id!)} className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-red-50 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  <button onClick={() => handleToggleStatus(item.id!, item.status)} className="p-2.5 bg-white text-gray-800 rounded-full hover:bg-gray-100 hover:text-primary">
                    {item.status === "published" ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <span className="text-[10px] uppercase tracking-[0.15em] text-[#3B6BB0] font-bold mb-1.5">
                  {item.city || "Showroom"} • {item.country || ""}
                </span>
                <h3 className="font-serif text-[18px] text-gray-900 leading-snug mb-2 line-clamp-2">{item.title}</h3>
                <p className="text-[12px] text-gray-500 line-clamp-2 mt-auto">{item.excerpt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DELETE MODAL */}
      {deleteItemId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4"><AlertTriangle className="w-6 h-6" /></div>
            <h3 className="font-serif text-xl mb-2">Delete Showroom?</h3>
            <div className="flex justify-center gap-3 mt-6">
              <button onClick={() => setDeleteItemId(null)} className="px-4 py-2 border rounded-md">Cancel</button>
              <button onClick={confirmDelete} className="px-4 py-2 bg-red-600 text-white rounded-md">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE/EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b bg-gray-50">
              <h2 className="font-serif text-2xl">{editingId ? "Edit" : "Create"} Showroom</h2>
              <button onClick={handleCancel}>✕</button>
            </div>

            <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
              {/* LEFT: FORM */}
              <form id="showroom-form" onSubmit={handleSubmit} className="w-full lg:w-1/2 p-6 overflow-y-auto space-y-4 border-r">
                
                <div>
                  <label className="text-xs font-semibold">Showroom Title *</label>
                  <input required value={draft.title} onChange={(e) => setDraft({...draft, title: e.target.value})} className="w-full border p-2 rounded" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">City</label>
                    <input value={draft.city || ""} onChange={(e) => setDraft({...draft, city: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Country</label>
                    <input value={draft.country || ""} onChange={(e) => setDraft({...draft, country: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold">Address</label>
                  <input value={draft.address || ""} onChange={(e) => setDraft({...draft, address: e.target.value})} className="w-full border p-2 rounded" />
                </div>

                <div>
                  <label className="text-xs font-semibold">Image URL *</label>
                  <input required value={draft.featured_image_url || ""} onChange={(e) => setDraft({...draft, featured_image_url: e.target.value})} className="w-full border p-2 rounded" />
                </div>

                <div>
                  <label className="text-xs font-semibold">Excerpt</label>
                  <textarea value={draft.excerpt} onChange={(e) => setDraft({...draft, excerpt: e.target.value})} rows={3} className="w-full border p-2 rounded" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Brand</label>
                    <input value={draft.brand || ""} onChange={(e) => setDraft({...draft, brand: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Website URL</label>
                    <input value={draft.website_url || ""} onChange={(e) => setDraft({...draft, website_url: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Contact Email</label>
                    <input type="email" value={draft.contact_email || ""} onChange={(e) => setDraft({...draft, contact_email: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Contact Phone</label>
                    <input value={draft.contact_phone || ""} onChange={(e) => setDraft({...draft, contact_phone: e.target.value})} className="w-full border p-2 rounded" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Layout Type</label>
                    <select value={draft.layout_type} onChange={(e) => setDraft({...draft, layout_type: e.target.value})} className="w-full border p-2 rounded">
                      <option value="featured">Featured (Left Large)</option>
                      <option value="card">Card (Grid)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Status</label>
                    <select value={draft.status} onChange={(e) => setDraft({...draft, status: e.target.value as any})} className="w-full border p-2 rounded">
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input type="checkbox" id="is_featured" checked={draft.is_featured} onChange={(e) => setDraft({...draft, is_featured: e.target.checked})} className="w-4 h-4 cursor-pointer" />
                  <label htmlFor="is_featured" className="text-sm font-bold text-gray-700 cursor-pointer">Mark as Featured Showroom</label>
                </div>

              </form>

              {/* RIGHT: LIVE PREVIEW */}
              <div className="w-full lg:w-1/2 bg-[#F3F8FF] p-6 overflow-y-auto hidden lg:block">
                <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400 block mb-4">Live Website Preview</span>
                
                <div className="bg-white p-4 shadow-sm border rounded-sm max-w-sm">
                  <div className="aspect-[4/3] bg-gray-100 mb-4 overflow-hidden">
                    {draft.featured_image_url ? (
                      <img src={draft.featured_image_url} className="w-full h-full object-cover" alt="Preview" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">Image</div>
                    )}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#3B6BB0] mb-1">
                    {draft.city || 'City'} / {draft.layout_type === 'featured' ? 'Featured' : 'Showroom'}
                  </div>
                  <h3 className="font-serif text-xl text-[#000615] mb-2">{draft.title || "Showroom Title"}</h3>
                  <p className="text-[13px] text-gray-600 line-clamp-2">{draft.excerpt || "Excerpt will appear here..."}</p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={handleCancel} className="px-5 py-2 border rounded">Cancel</button>
              <button type="submit" form="showroom-form" disabled={isSubmitting} className="px-5 py-2 bg-primary-container text-white rounded">
                {isSubmitting ? "Saving..." : "Save Showroom"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};