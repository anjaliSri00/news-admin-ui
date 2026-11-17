"use client";

import React, { useState, useEffect } from "react";
import { Loader2, Save, Plus, Trash2, Edit, Eye, EyeOff } from "lucide-react";
import { toast } from "react-toastify";
import fetchApiResponse from "../../helper/api_data_store";
import { useSession } from "next-auth/react";

interface OverviewScreenProps {
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
}

interface LayoutSlot {
  slot_name: string;
  type: string;
  id: string;
}

const ALLOWED_TYPES = [
  { label: "News", value: "news" },
  { label: "Projects", value: "project" },
  { label: "Furniture", value: "furniture" },
  { label: "Designers", value: "designer" },
  { label: "Editorials", value: "editorial" },
  { label: "Events", value: "event" },
  { label: "Design Tech", value: "design_tech" },
  { label: "Showrooms", value: "showroom" },
  { label: "Products", value: "product" },
  { label: "Home Decor", value: "home_decor" },
  { label: "Trends", value: "trend" },
];

// Helper to get only changed fields
function getChangedFields<T extends Record<string, any>>(original: T, updated: T): Partial<T> {
  const diff: Partial<T> = {};
  (Object.keys(updated) as Array<keyof T>).forEach((key) => {
    if (JSON.stringify(original[key]) !== JSON.stringify(updated[key])) {
      diff[key] = updated[key];
    }
  });
  return diff;
}

export const OverviewScreen = ({ isModalOpen, setIsModalOpen }: OverviewScreenProps) => {
  const { data: session } = useSession();

  const [originalLayout, setOriginalLayout] = useState<any>(null);
  const [existingLayoutId, setExistingLayoutId] = useState<string | null>(null);

  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [isLoadingLayout, setIsLoadingLayout] = useState(true);

  const [badge, setBadge] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [status, setStatus] = useState("draft");

  const [slots, setSlots] = useState<LayoutSlot[]>([
    { slot_name: "hero_left", type: "", id: "" },
    { slot_name: "middle_top", type: "", id: "" },
    { slot_name: "middle_bottom", type: "", id: "" },
    { slot_name: "radar_1", type: "", id: "" },
    { slot_name: "radar_2", type: "", id: "" },
    { slot_name: "radar_3", type: "", id: "" },
    { slot_name: "editor_note", type: "", id: "" },
  ]);

  const [selectedSlot, setSelectedSlot] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [editingSlotName, setEditingSlotName] = useState<string | null>(null);

  const [dropdownOptions, setDropdownOptions] = useState<any[]>([]);
  const [isOptionsLoading, setIsOptionsLoading] = useState(false);
  const [selectedItemsCache, setSelectedItemsCache] = useState<Record<string, string>>({});

  // 1. Fetch Existing Layout
  useEffect(() => {
    async function fetchLayout() {
      setIsLoadingLayout(true);
      try {
        const res = await fetchApiResponse<{ layouts: any[] }>(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/overview`,
          {
            headers: {
              "Access-Token": session?.accessToken || "",
              "Refresh-Token": session?.refreshToken || "",
            },
          }
        );

        if (res.meta?.status === 200 && res.data?.layouts && res.data.layouts.length > 0) {
          const layout = res.data.layouts[0];
          setOriginalLayout(layout);
          setExistingLayoutId(layout.id);
          setBadge(layout.badge || "");
          setSubtitle(layout.subtitle || "");
          setStatus(layout.status || "draft");

          setSlots([
            { slot_name: "hero_left", type: layout.hero_left_type || "", id: layout.hero_left_id || "" },
            { slot_name: "middle_top", type: layout.middle_top_type || "", id: layout.middle_top_id || "" },
            { slot_name: "middle_bottom", type: layout.middle_bottom_type || "", id: layout.middle_bottom_id || "" },
            { slot_name: "radar_1", type: layout.radar_1_type || "", id: layout.radar_1_id || "" },
            { slot_name: "radar_2", type: layout.radar_2_type || "", id: layout.radar_2_id || "" },
            { slot_name: "radar_3", type: layout.radar_3_type || "", id: layout.radar_3_id || "" },
            { slot_name: "editor_note", type: layout.editor_note_type || "", id: layout.editor_note_id || "" },
          ]);
        }
      } catch (err) {
        console.error("Failed to load layout", err);
      } finally {
        setIsLoadingLayout(false);
      }
    }
    fetchLayout();
  }, [session]);

  // 2. Fetch Dropdown Data based on selected Type
  useEffect(() => {
    if (!selectedType) {
      setDropdownOptions([]);
      return;
    }

    async function fetchOptions() {
      setIsOptionsLoading(true);
      try {
        const res = await fetchApiResponse<{ items: any[] }>(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/overview/available/${selectedType}?limit=50`,
          {
            headers: {
              "Access-Token": session?.accessToken || "",
              "Refresh-Token": session?.refreshToken || "",
            },
          }
        );
        setDropdownOptions(res.data?.items || []);
      } catch (err) {
        console.error("Failed to fetch options:", err);
      } finally {
        setIsOptionsLoading(false);
      }
    }
    fetchOptions();
  }, [selectedType, session]);

  // 3. Edit Button Click
  const handleEditSlotClick = (slot: LayoutSlot) => {
    setEditingSlotName(slot.slot_name);
    setSelectedSlot(slot.slot_name);
    setSelectedType(slot.type);
    setSelectedItemId(slot.id); // Will be auto-selected when dropdownOptions load
  };

  // 4. Add or Update Slot
  const handleAddOrUpdateSlot = () => {
    if (!selectedSlot || !selectedType || !selectedItemId) {
      return toast.error("Please select all fields");
    }

    if (!editingSlotName) {
      const existingSlot = slots.find((s) => s.slot_name === selectedSlot);
      if (existingSlot && existingSlot.id) return toast.error("Slot already filled. Edit it instead.");
    }

    const selectedItem = dropdownOptions.find((item) => item.id === selectedItemId);
    const title = selectedItem ? (selectedItem.title || selectedItem.name) : selectedItemId;

    setSelectedItemsCache((prev) => ({ ...prev, [selectedItemId]: title }));
    setSlots((prev) =>
      prev.map((s) =>
        s.slot_name === selectedSlot ? { ...s, type: selectedType, id: selectedItemId } : s
      )
    );

    // Reset Form
    setSelectedType("");
    setSelectedItemId("");
    setSelectedSlot("");
    setEditingSlotName(null);
    toast.success(editingSlotName ? "Slot updated!" : "Slot filled!");
  };

  // 5. Remove Slot
  const handleRemoveSlot = (slotName: string) => {
    setSlots((prev) =>
      prev.map((s) => (s.slot_name === slotName ? { ...s, type: "", id: "" } : s))
    );
    if (editingSlotName === slotName) {
      setEditingSlotName(null);
      setSelectedSlot("");
      setSelectedType("");
      setSelectedItemId("");
    }
  };

  // 6. Save Layout (Create or Update)
  const handleSaveLayout = async () => {
    setIsSavingLayout(true);
    try {
      const currentPayload = {
        badge, subtitle, status,
        hero_left_type: slots.find(s => s.slot_name === "hero_left")?.type || "",
        hero_left_id: slots.find(s => s.slot_name === "hero_left")?.id || "",
        middle_top_type: slots.find(s => s.slot_name === "middle_top")?.type || "",
        middle_top_id: slots.find(s => s.slot_name === "middle_top")?.id || "",
        middle_bottom_type: slots.find(s => s.slot_name === "middle_bottom")?.type || "",
        middle_bottom_id: slots.find(s => s.slot_name === "middle_bottom")?.id || "",
        radar_1_type: slots.find(s => s.slot_name === "radar_1")?.type || "",
        radar_1_id: slots.find(s => s.slot_name === "radar_1")?.id || "",
        radar_2_type: slots.find(s => s.slot_name === "radar_2")?.type || "",
        radar_2_id: slots.find(s => s.slot_name === "radar_2")?.id || "",
        radar_3_type: slots.find(s => s.slot_name === "radar_3")?.type || "",
        radar_3_id: slots.find(s => s.slot_name === "radar_3")?.id || "",
        editor_note_type: slots.find(s => s.slot_name === "editor_note")?.type || "",
        editor_note_id: slots.find(s => s.slot_name === "editor_note")?.id || "",
      };

      let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/overview`;
      let method = "POST";
      let dataToSend: any = currentPayload;

      if (existingLayoutId && originalLayout) {
        url = `${url}/${existingLayoutId}`;
        method = "PUT";
        
        const changed = getChangedFields(originalLayout, currentPayload);
        if (Object.keys(changed).length === 0) {
          toast.info("No changes made.");
          setIsSavingLayout(false);
          return;
        }
        dataToSend = changed;
      }

      const res = await fetchApiResponse(url, {
        method,
        headers: { 
          "Content-Type": "application/json", 
          "Access-Token": session?.accessToken || "", 
          "Refresh-Token": session?.refreshToken || "" 
        },
        body: JSON.stringify(dataToSend),
      });

      if (res.meta?.status === 200 || res.meta?.status === 201) {
        toast.success(existingLayoutId ? "Layout updated!" : "Layout created!");
        setIsModalOpen(false);
      }

    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setIsSavingLayout(false);
    }
  };
  // 8. Toggle Status
  const handleToggleStatus = async () => {
    if (!existingLayoutId) return;
    const newStatus = status === "published" ? "draft" : "published";
    setStatus(newStatus);
    try {
      const res = await fetchApiResponse(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/overview/${existingLayoutId}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json", 
          "Access-Token": session?.accessToken || "",
          "Refresh-Token": session?.refreshToken || "", },
          body: JSON.stringify({ status: newStatus }),
        }
      );
      if (res.meta?.status !== 200) setStatus(status);
    } catch (err) {
      setStatus(status);
    }
  };

  if (isLoadingLayout) return <div className="p-20 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="w-full flex flex-col p-6 space-y-6">
      <section className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
        <div className="flex justify-between items-center border-b pb-4 mb-4">
          <div>
            <h2 className="font-serif text-2xl text-primary">Homepage Overview Layout</h2>
            <span className="text-xs text-gray-500">Status: <strong className="uppercase">{status}</strong></span>
          </div>
          <div className="flex gap-2">
            {existingLayoutId && (
              <>
                <button onClick={handleToggleStatus} className={`px-3 py-2 text-sm rounded flex items-center gap-1 ${status === "published" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-700"}`}>
                  {status === "published" ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {status === "published" ? "Unpublish" : "Publish"}
                </button>
              
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-xs font-semibold mb-1">Badge</label>
            <input value={badge} onChange={(e) => setBadge(e.target.value)} className="w-full border p-2 rounded" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Subtitle</label>
            <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="w-full border p-2 rounded" />
          </div>
        </div>

        {/* Add / Edit Content Section */}
        <div className="bg-gray-50 border p-4 rounded mb-6">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold uppercase text-[#3B6BB0]">
              {editingSlotName ? "Update Slot Content" : "Add Content to Slot"}
            </h3>
            {editingSlotName && (
              <button 
                onClick={() => {
                  setEditingSlotName(null);
                  setSelectedSlot("");
                  setSelectedType("");
                  setSelectedItemId("");
                }} 
                className="text-xs text-red-500 underline"
              >
                Cancel Edit
              </button>
            )}
          </div>
          
          <div className="flex flex-col md:flex-row gap-4">
            <select
              value={selectedSlot}
              onChange={(e) => setSelectedSlot(e.target.value)}
              disabled={!!editingSlotName}
              className="w-full md:w-1/4 border p-2 rounded disabled:bg-gray-200"
            >
              <option value="">-- Choose Slot --</option>
              <option value="hero_left">Hero (Left)</option>
              <option value="middle_top">Middle (Top)</option>
              <option value="middle_bottom">Middle (Bottom)</option>
              <option value="radar_1">Radar 1</option>
              <option value="radar_2">Radar 2</option>
              <option value="radar_3">Radar 3</option>
              <option value="editor_note">Editor's Note</option>
            </select>

            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setSelectedItemId("");
              }}
              className="w-full md:w-1/4 border p-2 rounded"
            >
              <option value="">-- Choose Category --</option>
              {ALLOWED_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>

            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              disabled={!selectedType || isOptionsLoading}
              className="w-full md:w-2/4 border p-2 rounded disabled:bg-gray-100"
            >
              <option value="">
                {isOptionsLoading ? "Loading..." : "-- Choose Article --"}
              </option>
              {dropdownOptions.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.title || art.name || "Untitled"}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleAddOrUpdateSlot}
            disabled={isOptionsLoading}
            className={`mt-3 flex items-center gap-2 text-white px-4 py-2 text-sm rounded disabled:opacity-50 ${editingSlotName ? 'bg-blue-600 hover:bg-blue-700' : 'bg-black'}`}
          >
            {editingSlotName ? <Edit className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editingSlotName ? "Update Slot" : "Add to Slot"}
          </button>
        </div>

        {/* Current Layout with Edit/Delete Options */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold uppercase text-[#3B6BB0]">Current Layout</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {slots.map((slot) => (
              <div key={slot.slot_name} className={`p-4 border rounded flex justify-between items-center ${slot.id ? 'bg-white' : 'bg-gray-50 border-dashed'}`}>
                <div>
                  <span className="text-[10px] font-bold text-gray-500 uppercase block">{slot.slot_name.replace('_', ' ')}</span>
                  <span className="font-medium">{slot.id ? (selectedItemsCache[slot.id] || slot.id) : "Empty Slot"}</span>
                </div>
                {slot.id && (
                  <div className="flex items-center gap-2">
                    <button onClick={() => handleEditSlotClick(slot)} className="text-blue-500 hover:text-blue-700 p-1" title="Edit Slot">
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleRemoveSlot(slot.slot_name)} className="text-red-500 hover:text-red-700 p-1" title="Remove Slot">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t pt-4">
          <label className="block text-xs font-semibold mb-1">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full md:w-1/3 border p-2 rounded">
            <option value="draft">Draft (Hidden)</option>
            <option value="published">Published (Live)</option>
          </select>
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <button onClick={handleSaveLayout} disabled={isSavingLayout} className="flex items-center gap-2 px-6 py-3 bg-primary-container text-white rounded font-semibold">
          {isSavingLayout ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} 
          {existingLayoutId ? "Update Layout" : "Create Layout"}
        </button>
      </div>
    </div>
  );
};