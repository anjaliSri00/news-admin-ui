"use client";

import React, { useState, useEffect } from "react";
import { Edit, Loader2, Save } from "lucide-react";
import { toast } from "react-toastify";
import fetchApiResponse from "../../helper/api_data_store";
import { useSession } from "next-auth/react";


interface OverviewScreenProps {
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
}

export const OverviewScreen = ({  
  isModalOpen, 
  setIsModalOpen 
}: OverviewScreenProps) => {
  const { data: session } = useSession();

  // State for Homepage Layout
  const [layoutData, setLayoutData] = useState<any | null>(null);
  const [isLayoutLoading, setIsLayoutLoading] = useState(true);
  // const [isLayoutModalOpen, setIsLayoutModalOpen] = useState(false);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [draftLayout, setDraftLayout] = useState<any | null>(null);

  // Dropdown Data State (Articles)
  const [availableArticles, setAvailableArticles] = useState<any[]>([]);

  // 1. Fetch Layout Data & Available Articles on Mount
  useEffect(() => {
    async function fetchData() {
      try {
        // Fetch Layout Config
        const layoutRes = await fetchApiResponse<{ layout: any }>(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/homepage-layout`,
          { headers: {
            "Access-Token": session?.accessToken || "" ,
            "Refresh-Token":session?.refreshToken || ""
          } }
        );

        // Fetch All Published Articles for Dropdown (Using News API as example)
        const articlesRes = await fetchApiResponse<{ news: any[] }>(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/news?limit=50`,
          { headers: { "Access-Token": session?.accessToken || "",
            "Refresh-Token": session?.refreshToken || ""
          } }
        );

        if (articlesRes.meta?.status === 200 && articlesRes.data?.news) {
          setAvailableArticles(articlesRes.data.news);
        }

        if (layoutRes.meta?.status === 200 && layoutRes.data?.layout) {
          setLayoutData(layoutRes.data.layout);
        } else {
          // Fallback Empty Structure
          setLayoutData({
            mainArticleId: "",
            sideArticleIds: ["", ""],
            radarItemIds: ["", "", ""],
            editorNote: { quote: "", author: "" },
          });
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setIsLayoutLoading(false);
      }
    }
    fetchData();
  }, [session]);

  // 2. Open Modal
  const handleOpenLayoutEdit = () => {
     const initialData = layoutData || {
    mainArticleId: "",
    sideArticleIds: ["", ""],
    radarItemIds: ["", "", ""],
    editorNote: { quote: "", author: "" },
  }
    setDraftLayout(JSON.parse(JSON.stringify(initialData)));
    setIsModalOpen(true);
  };

  // 3. Save Layout
  const handleSaveLayout = async () => {
    setIsSavingLayout(true);
    try {
      const res = await fetchApiResponse(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/internal-dashboard/homepage-layout`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            "Access-Token": session?.accessToken || "",
            "Refresh-Token":session?.refreshToken || ""
          },
          body: JSON.stringify(draftLayout),
        }
      );

      if (res.meta?.status === 200 || res.meta?.status === 201) {
        setLayoutData(draftLayout);
        toast.success("Homepage Layout updated!");
        setIsModalOpen(false);
      } else {
        toast.error(res.meta?.message || "Failed to update layout");
      }
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setIsSavingLayout(false);
    }
  };

  // Helper: Get Article Title by ID for Display
  const getArticleTitle = (id: string) => {
    const article = availableArticles.find((a) => a.id === id);
    return article ? article.title : "Select an Article";
  };

  if (isLayoutLoading) {
    return <div className="p-20 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="w-full flex flex-col p-6 space-y-6">
      {/* 1. HOMEPAGE FEATURED LAYOUT MANAGER */}
      <section className="">
        {/* Read-only Preview */}
        {layoutData && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 border-r pr-6">
              <span className="text-[10px] font-bold text-[#3B6BB0] uppercase">Main Article</span>
              <h3 className="font-serif text-3xl mt-1 mb-2">
                {getArticleTitle(layoutData.mainArticleId)}
              </h3>
            </div>
            <div className="lg:col-span-3 border-r pr-6 space-y-4">
              {layoutData.sideArticleIds?.map((id: string, idx: number) => (
                <div key={idx}>
                  <span className="text-[10px] font-bold text-[#3B6BB0] uppercase">Side Article {idx + 1}</span>
                  <h4 className="font-serif text-lg leading-tight">{getArticleTitle(id)}</h4>
                </div>
              ))}
              <div>
              </div>
            </div>
            <div className="lg:col-span-3">
              <h4 className="font-serif text-xl mb-3">On our radar</h4>
              <ul className="space-y-3 text-sm mb-6">
                {layoutData.radarItemIds?.map((id: string, idx: number) => (
                  <li key={idx}>
                    <span className="font-serif leading-tight">{getArticleTitle(id)}</span>
                  </li>
                ))}
              </ul>
              <div className="bg-[#F0F6FA] p-4 mt-4">
                <span className="text-[10px] font-bold text-gray-500 uppercase">A note from the editor</span>
                <p className="italic text-sm mt-1">"{layoutData.editorNote?.quote}"</p>
              </div>
            </div>
          </div>
        )}
      </section>
      {/* MODAL FOR EDITING LAYOUT */}
      {(isModalOpen || draftLayout) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b bg-gray-50">
              <h2 className="font-serif text-2xl">Edit Homepage Layout</h2>
              <button onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {/* Main Article Dropdown */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#3B6BB0]">
                  Main Article (Large Left)
                </h3>
                <select
                  value={draftLayout.mainArticleId || ""}
                  onChange={(e) =>
                    setDraftLayout({ ...draftLayout, mainArticleId: e.target.value })
                  }
                  className="w-full border p-2 rounded"
                >
                  <option value="">-- Select Article --</option>
                  {availableArticles.map((art) => (
                    <option key={art.id} value={art.id}>
                      {art.title} ({art.category?.[0] || 'News'})
                    </option>
                  ))}
                </select>
              </div>
              {/* Side Articles Dropdowns */}
              <div className="space-y-3 border-t pt-6">
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#3B6BB0]">
                  Side Articles (Middle)
                </h3>
                {draftLayout.sideArticleIds?.map((id: string, idx: number) => (
                  <select
                    key={idx}
                    value={id || ""}
                    onChange={(e) => {
                      const newSide = [...draftLayout.sideArticleIds];
                      newSide[idx] = e.target.value;
                      setDraftLayout({ ...draftLayout, sideArticleIds: newSide });
                    }}
                    className="w-full border p-2 rounded mb-2"
                  >
                    <option value="">-- Select Article {idx + 1} --</option>
                    {availableArticles.map((art) => (
                      <option key={art.id} value={art.id}>
                        {art.title}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
              {/* Radar Items Dropdowns */}
              <div className="space-y-3 border-t pt-6">
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#3B6BB0]">
                  On Our Radar (Right List)
                </h3>
                {draftLayout.radarItemIds?.map((id: string, idx: number) => (
                  <select
                    key={idx}
                    value={id || ""}
                    onChange={(e) => {
                      const newRadar = [...draftLayout.radarItemIds];
                      newRadar[idx] = e.target.value;
                      setDraftLayout({ ...draftLayout, radarItemIds: newRadar });
                    }}
                    className="w-full border p-2 rounded mb-2"
                  >
                    <option value="">-- Select Radar Item {idx + 1} --</option>
                    {availableArticles.map((art) => (
                      <option key={art.id} value={art.id}>
                        {art.title}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
              {/* Editor's Note */}
              <div className="space-y-3 border-t pt-6">
                <h3 className="text-sm font-bold uppercase tracking-widest text-[#3B6BB0]">
                  Editor's Note
                </h3>
                <textarea
                  value={draftLayout.editorNote?.quote || ""}
                  onChange={(e) =>
                    setDraftLayout({
                      ...draftLayout,
                      editorNote: { ...draftLayout.editorNote, quote: e.target.value },
                    })
                  }
                  className="w-full border p-2 rounded"
                  placeholder="Quote"
                  rows={2}
                />
                <input
                  value={draftLayout.editorNote?.author || ""}
                  onChange={(e) =>
                    setDraftLayout({
                      ...draftLayout,
                      editorNote: { ...draftLayout.editorNote, author: e.target.value },
                    })
                  }
                  className="w-full border p-2 rounded"
                  placeholder="Author Name"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-3 bg-gray-50">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 border rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveLayout}
                disabled={isSavingLayout}
                className="flex items-center gap-2 px-5 py-2 bg-primary-container text-white rounded"
              >
                {isSavingLayout ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Layout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};