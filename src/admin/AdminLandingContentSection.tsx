import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Globe,
  Image as ImageIcon,
  Mail,
  MessageSquareQuote,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminDashboardSnapshot } from '../lib/adminFirestoreService';
import { SERVICE_CATEGORIES } from '../data/servicesCatalog';
import {
  DEFAULT_PUBLIC_SITE_CONFIG,
  deleteAdminPublicReview,
  deleteAdminWorkProgress,
  fetchAdminContactInquiries,
  fetchAdminPublicReviews,
  fetchAdminWorkProgress,
  fetchPublicSiteConfig,
  LANDING_ABOUT_IMAGE,
  LANDING_HERO_IMAGE,
  LANDING_PROGRESS_IMAGE,
  saveAdminPublicReview,
  saveAdminWorkProgress,
  savePublicSiteConfig,
} from '../lib/landingContentService';
import {
  PublicContactInquiry,
  PublicCustomerReview,
  PublicSiteConfig,
  PublicWorkProgressItem,
  WorkProgressStage,
} from '../types/app';
import { ADMIN_INPUT_CLS, ADMIN_LABEL_CLS, AdminEmptyState } from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

type CmsTab = 'hero' | 'about' | 'work_progress' | 'reviews' | 'contact_footer' | 'seo';

const CMS_TABS: { id: CmsTab; label: string }[] = [
  { id: 'hero', label: '1. Hero Section' },
  { id: 'about', label: '2. About Us' },
  { id: 'work_progress', label: '3. Work Progress' },
  { id: 'reviews', label: '4. Customer Reviews' },
  { id: 'contact_footer', label: '5. Contact & Footer' },
  { id: 'seo', label: '6. SEO Settings' },
];

async function compressImageToDataUrl(file: File, maxDim = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 400000) {
          resolve(canvas.toDataURL('image/jpeg', 0.55));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const AdminLandingContentSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onToast: (msg: string) => void;
  onPreviewPublicSite?: () => void;
  jumpRequest?: { tab: 'hero' | 'reviews'; nonce: number };
  onReviewsChanged?: () => Promise<void>;
}> = ({ data, actor, onToast, onPreviewPublicSite, jumpRequest, onReviewsChanged }) => {
  const [activeTab, setActiveTab] = useState<CmsTab>(jumpRequest?.nonce ? jumpRequest.tab : 'hero');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (jumpRequest && jumpRequest.nonce > 0) {
      setActiveTab(jumpRequest.tab);
    }
  }, [jumpRequest]);

  const [config, setConfig] = useState<PublicSiteConfig>({
    ...DEFAULT_PUBLIC_SITE_CONFIG,
    contactEmail: data.settings.supportEmail || DEFAULT_PUBLIC_SITE_CONFIG.contactEmail,
    contactWhatsapp: data.settings.supportWhatsapp || DEFAULT_PUBLIC_SITE_CONFIG.contactWhatsapp,
  });

  const [workItems, setWorkItems] = useState<PublicWorkProgressItem[]>([]);
  const [reviews, setReviews] = useState<PublicCustomerReview[]>([]);
  const [inquiries, setInquiries] = useState<PublicContactInquiry[]>([]);

  // Work Progress form
  const [wpEditId, setWpEditId] = useState<string | undefined>(undefined);
  const [wpTitle, setWpTitle] = useState('');
  const [wpStage, setWpStage] = useState<WorkProgressStage>('after');
  const [wpMediaType, setWpMediaType] = useState<'image' | 'video'>('image');
  const [wpMediaUrl, setWpMediaUrl] = useState(LANDING_PROGRESS_IMAGE);
  const [wpThumbUrl, setWpThumbUrl] = useState('');
  const [wpCaption, setWpCaption] = useState('');
  const [wpServiceName, setWpServiceName] = useState(data.services[0]?.titleEn || 'Grave Cleaning');
  const [wpCity, setWpCity] = useState('Karachi');
  const [wpCemetery, setWpCemetery] = useState(
    data.cemeteries[0]?.name || 'Wadi-e-Hussain Cemetery',
  );
  const [wpCompletionDate, setWpCompletionDate] = useState(new Date().toISOString().slice(0, 10));
  const [wpApproved, setWpApproved] = useState(false);
  const [wpPublished, setWpPublished] = useState(false);

  // Review moderation form
  const [revEditId, setRevEditId] = useState<string | undefined>(undefined);
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revText, setRevText] = useState('');
  const [revCategory, setRevCategory] = useState(
    `${SERVICE_CATEGORIES[0].code}. ${SERVICE_CATEGORIES[0].labelEn}`,
  );
  const [revDate, setRevDate] = useState(new Date().toISOString().slice(0, 10));
  const [revApproved, setRevApproved] = useState(false);
  const [revPublished, setRevPublished] = useState(false);

  const loadCmsData = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, wp, revs, inqs] = await Promise.all([
        fetchPublicSiteConfig(),
        fetchAdminWorkProgress(),
        fetchAdminPublicReviews(),
        fetchAdminContactInquiries(actor.uid),
      ]);
      setConfig({
        ...cfg,
        contactEmail: cfg.contactEmail || data.settings.supportEmail,
        contactWhatsapp: cfg.contactWhatsapp || data.settings.supportWhatsapp,
      });
      setWorkItems(wp);
      setReviews(revs);
      setInquiries(inqs);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load website content.');
    } finally {
      setLoading(false);
    }
  }, [actor.uid, data.settings.supportEmail, data.settings.supportWhatsapp, onToast]);

  useEffect(() => {
    loadCmsData();
  }, [loadCmsData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await savePublicSiteConfig(config, actor.uid, actor.email);
      onToast('Public website content saved and synced live.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save website configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (
    file: File | undefined,
    onResult: (dataUrl: string) => void,
  ) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onResult(dataUrl);
      onToast('Image uploaded and optimized for fast web delivery.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const resetWpForm = () => {
    setWpEditId(undefined);
    setWpTitle('');
    setWpStage('after');
    setWpMediaType('image');
    setWpMediaUrl(LANDING_PROGRESS_IMAGE);
    setWpThumbUrl('');
    setWpCaption('');
    setWpServiceName(data.services[0]?.titleEn || 'Grave Cleaning');
    setWpCity('Karachi');
    setWpCemetery(data.cemeteries[0]?.name || 'Wadi-e-Hussain Cemetery');
    setWpCompletionDate(new Date().toISOString().slice(0, 10));
    setWpApproved(false);
    setWpPublished(false);
  };

  const handleSaveWorkItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wpTitle.trim() || !wpMediaUrl.trim()) {
      onToast('Title and media URL/image are required.');
      return;
    }
    setSaving(true);
    try {
      const matchedService = data.services.find((s) => s.titleEn === wpServiceName);
      await saveAdminWorkProgress(
        {
          id: wpEditId,
          title: wpTitle.trim(),
          stage: wpStage,
          mediaType: wpMediaType,
          mediaUrl: wpMediaUrl.trim(),
          thumbnailUrl: wpThumbUrl.trim() || undefined,
          caption: wpCaption.trim(),
          serviceId: matchedService?.id,
          serviceName: wpServiceName.trim() || 'Grave Care',
          city: wpCity.trim() || 'Karachi',
          cemeteryName: wpCemetery.trim() || 'Karachi Cemetery',
          completionDate: wpCompletionDate.trim() || new Date().toISOString().slice(0, 10),
          approvedForPublic: wpApproved,
          published: wpPublished,
        },
        actor.uid,
        actor.email,
      );
      await loadCmsData();
      resetWpForm();
      onToast('Work progress entry saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save work progress item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleWorkPublish = async (item: PublicWorkProgressItem) => {
    setSaving(true);
    try {
      const nextPublished = !item.published;
      await saveAdminWorkProgress(
        {
          ...item,
          approvedForPublic: nextPublished ? true : item.approvedForPublic,
          published: nextPublished,
        },
        actor.uid,
        actor.email,
      );
      await loadCmsData();
      onToast(nextPublished ? 'Gallery item approved & published.' : 'Gallery item unpublished.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update publication status.');
    } finally {
      setSaving(false);
    }
  };

  const resetReviewForm = () => {
    setRevEditId(undefined);
    setRevName('');
    setRevRating(5);
    setRevText('');
    setRevCategory(`${SERVICE_CATEGORIES[0].code}. ${SERVICE_CATEGORIES[0].labelEn}`);
    setRevDate(new Date().toISOString().slice(0, 10));
    setRevApproved(false);
    setRevPublished(false);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revName.trim().length < 2 || revText.trim().length < 10) {
      onToast('Display name and review text (minimum 10 characters) are required.');
      return;
    }
    setSaving(true);
    try {
      await saveAdminPublicReview(
        {
          id: revEditId,
          displayName: revName.trim(),
          rating: revRating,
          reviewText: revText.trim(),
          serviceCategory: revCategory.trim() || 'Grave Care',
          reviewDate: revDate.trim() || new Date().toISOString().slice(0, 10),
          approvedForPublic: revApproved,
          published: revPublished,
        },
        actor.uid,
        actor.email,
      );
      await loadCmsData();
      if (onReviewsChanged) await onReviewsChanged();
      resetReviewForm();
      onToast('Customer review saved.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save customer review.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleReviewPublish = async (rev: PublicCustomerReview) => {
    setSaving(true);
    try {
      const nextPublished = !rev.published;
      await saveAdminPublicReview(
        {
          ...rev,
          approvedForPublic: nextPublished ? true : rev.approvedForPublic,
          published: nextPublished,
        },
        actor.uid,
        actor.email,
      );
      await loadCmsData();
      if (onReviewsChanged) await onReviewsChanged();
      onToast(nextPublished ? 'Review approved & published live.' : 'Review unpublished.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update review status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFE8D8] text-[#183F32]">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#183F32]">
              Public Landing Website Content &amp; SEO Manager
            </h2>
            <p className="text-xs text-[#65716B]">
              Changes published here sync live to the public website without affecting the Customer Mobile App or existing Admin workflows.
            </p>
          </div>
        </div>
        {onPreviewPublicSite ? (
          <button
            type="button"
            onClick={onPreviewPublicSite}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D8C7A2] bg-[#F7F5EF] px-3.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
          >
            <Eye className="h-3.5 w-3.5" /> Preview Public Landing Page
          </button>
        ) : null}
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E6DFD1] pb-3">
        {CMS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          const pendingCount =
            tab.id === 'reviews'
              ? reviews.filter((r) => !r.approvedForPublic || !r.published).length
              : 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#183F32] text-[#F7F5EF]'
                  : 'border border-[#E6DFD1] bg-white text-[#414B47] hover:bg-[#EFE8D8]/60'
              }`}
            >
              <span>{tab.label}</span>
              {pendingCount > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? 'bg-[#D8C7A2] text-[#183F32]' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {pendingCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E6DFD1] bg-white p-8 text-center text-xs text-[#65716B]">
          Loading website configuration from Firebase…
        </div>
      ) : null}

      {/* TAB 1: HERO SECTION MANAGEMENT */}
      {!loading && activeTab === 'hero' && (
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-2xl border border-[#E6DFD1] bg-white p-6"
        >
          <h3 className="text-sm font-bold text-[#183F32]">Hero Section Management</h3>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Hero Headline</label>
                <input
                  required
                  maxLength={180}
                  value={config.heroHeadline}
                  onChange={(e) => setConfig({ ...config, heroHeadline: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Hero Description</label>
                <textarea
                  required
                  rows={4}
                  maxLength={600}
                  value={config.heroDescription}
                  onChange={(e) => setConfig({ ...config, heroDescription: e.target.value })}
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={ADMIN_LABEL_CLS}>Primary CTA Text</label>
                  <input
                    maxLength={60}
                    value={config.heroPrimaryCtaText}
                    onChange={(e) => setConfig({ ...config, heroPrimaryCtaText: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Primary CTA Link</label>
                  <input
                    maxLength={240}
                    value={config.heroPrimaryCtaLink}
                    onChange={(e) => setConfig({ ...config, heroPrimaryCtaLink: e.target.value })}
                    placeholder="?view=customer"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Secondary CTA Text</label>
                  <input
                    maxLength={60}
                    value={config.heroSecondaryCtaText}
                    onChange={(e) =>
                      setConfig({ ...config, heroSecondaryCtaText: e.target.value })
                    }
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Secondary CTA Link</label>
                  <input
                    maxLength={240}
                    value={config.heroSecondaryCtaLink}
                    onChange={(e) =>
                      setConfig({ ...config, heroSecondaryCtaLink: e.target.value })
                    }
                    placeholder="#services"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <label className={ADMIN_LABEL_CLS}>Hero Image URL or Upload</label>
              <div className="overflow-hidden rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]">
                <img
                  src={config.heroImageUrl || LANDING_HERO_IMAGE}
                  alt="Hero preview"
                  className="h-48 w-full object-cover"
                />
              </div>
              <input
                value={config.heroImageUrl}
                onChange={(e) => setConfig({ ...config, heroImageUrl: e.target.value })}
                placeholder="/src/assets/images/... or https://..."
                className={ADMIN_INPUT_CLS}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3 py-2 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]">
                <Upload className="h-3.5 w-3.5" /> Upload Hero Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) =>
                      setConfig((prev) => ({ ...prev, heroImageUrl: url })),
                    )
                  }
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E6DFD1] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Hero Section'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: ABOUT US MANAGEMENT */}
      {!loading && activeTab === 'about' && (
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-2xl border border-[#E6DFD1] bg-white p-6"
        >
          <h3 className="text-sm font-bold text-[#183F32]">About Us Management</h3>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>About Us Heading</label>
                <input
                  required
                  maxLength={160}
                  value={config.aboutHeading}
                  onChange={(e) => setConfig({ ...config, aboutHeading: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>About Us Description</label>
                <textarea
                  required
                  rows={7}
                  maxLength={1600}
                  value={config.aboutDescription}
                  onChange={(e) => setConfig({ ...config, aboutDescription: e.target.value })}
                  className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
                />
              </div>
            </div>
            <div className="space-y-3">
              <label className={ADMIN_LABEL_CLS}>Supporting Image</label>
              <div className="overflow-hidden rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]">
                <img
                  src={config.aboutImageUrl || LANDING_ABOUT_IMAGE}
                  alt="About section preview"
                  className="h-48 w-full object-cover"
                />
              </div>
              <input
                value={config.aboutImageUrl}
                onChange={(e) => setConfig({ ...config, aboutImageUrl: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3 py-2 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]">
                <Upload className="h-3.5 w-3.5" /> Upload Supporting Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageUpload(e.target.files?.[0], (url) =>
                      setConfig((prev) => ({ ...prev, aboutImageUrl: url })),
                    )
                  }
                />
              </label>
            </div>
          </div>
          <div className="flex justify-end border-t border-[#E6DFD1] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save About Us Section'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: WORK PROGRESS GALLERY MANAGEMENT */}
      {!loading && activeTab === 'work_progress' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveWorkItem}
            className="space-y-3 rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#183F32]">
                <ImageIcon className="h-4 w-4" />
                {wpEditId ? 'Edit Work Progress Entry' : 'Add Public Work Progress Entry'}
              </h3>
              {wpEditId ? (
                <button
                  type="button"
                  onClick={resetWpForm}
                  className="text-xs font-semibold text-[#65716B] hover:text-[#183F32]"
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>
            <p className="text-[11px] text-[#65716B]">
              Privacy safeguard: Never include customer names, grave IDs, certificates, or phone numbers in public gallery entries.
            </p>

            <div>
              <label className={ADMIN_LABEL_CLS}>Title *</label>
              <input
                required
                maxLength={140}
                value={wpTitle}
                onChange={(e) => setWpTitle(e.target.value)}
                placeholder="e.g., Marble washing & floral placement"
                className={ADMIN_INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Progress Stage</label>
                <select
                  value={wpStage}
                  onChange={(e) => setWpStage(e.target.value as WorkProgressStage)}
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="before">Before Service</option>
                  <option value="during">Work in Progress</option>
                  <option value="after">After Service</option>
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Media Type</label>
                <select
                  value={wpMediaType}
                  onChange={(e) => setWpMediaType(e.target.value as 'image' | 'video')}
                  className={ADMIN_INPUT_CLS}
                >
                  <option value="image">Photograph</option>
                  <option value="video">Video URL (MP4/WebM)</option>
                </select>
              </div>
            </div>

            <div>
              <label className={ADMIN_LABEL_CLS}>
                {wpMediaType === 'video' ? 'Video URL (HTTPS)' : 'Image URL or Upload'}
              </label>
              <input
                required
                value={wpMediaUrl}
                onChange={(e) => setWpMediaUrl(e.target.value)}
                placeholder="https://... or upload below"
                className={ADMIN_INPUT_CLS}
              />
              {wpMediaType === 'image' ? (
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3 py-1.5 text-xs font-semibold text-[#183F32]">
                  <Upload className="h-3.5 w-3.5" /> Upload Photograph
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) =>
                      handleImageUpload(e.target.files?.[0], (url) => setWpMediaUrl(url))
                    }
                  />
                </label>
              ) : (
                <input
                  value={wpThumbUrl}
                  onChange={(e) => setWpThumbUrl(e.target.value)}
                  placeholder="Optional poster thumbnail URL"
                  className={`${ADMIN_INPUT_CLS} mt-2`}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Service Reference</label>
                <input
                  value={wpServiceName}
                  onChange={(e) => setWpServiceName(e.target.value)}
                  list="cms-services-list"
                  className={ADMIN_INPUT_CLS}
                />
                <datalist id="cms-services-list">
                  {data.services.map((s) => (
                    <option key={s.id} value={s.titleEn} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Completion Date</label>
                <input
                  type="date"
                  value={wpCompletionDate}
                  onChange={(e) => setWpCompletionDate(e.target.value)}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>City</label>
                <input
                  value={wpCity}
                  onChange={(e) => setWpCity(e.target.value)}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Approved Cemetery</label>
                <input
                  value={wpCemetery}
                  onChange={(e) => setWpCemetery(e.target.value)}
                  list="cms-cemeteries-list"
                  className={ADMIN_INPUT_CLS}
                />
                <datalist id="cms-cemeteries-list">
                  {data.cemeteries.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className={ADMIN_LABEL_CLS}>Caption (Anonymized)</label>
              <textarea
                rows={2}
                maxLength={400}
                value={wpCaption}
                onChange={(e) => setWpCaption(e.target.value)}
                placeholder="Brief respectful summary of work performed"
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>

            <div className="space-y-2 rounded-xl bg-[#F7F5EF] p-3 text-xs">
              <label className="flex items-center gap-2 font-medium text-[#183F32]">
                <input
                  type="checkbox"
                  checked={wpApproved}
                  onChange={(e) => setWpApproved(e.target.checked)}
                />
                Approved for public display (verified free of private customer details)
              </label>
              <label className="flex items-center gap-2 font-medium text-[#183F32]">
                <input
                  type="checkbox"
                  checked={wpPublished}
                  onChange={(e) => setWpPublished(e.target.checked)}
                />
                Publish live on public landing page
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {wpEditId ? 'Update Gallery Entry' : 'Save Gallery Entry'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-7">
            <h3 className="mb-3 text-sm font-bold text-[#183F32]">
              Managed Work Progress Entries ({workItems.length})
            </h3>
            {workItems.length === 0 ? (
              <AdminEmptyState
                title="No public work progress media added yet"
                description="Upload anonymized before, during, or after photos/videos and approve them for public display."
              />
            ) : (
              <div className="divide-y divide-[#E6DFD1]">
                {workItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          item.mediaType === 'video'
                            ? item.thumbnailUrl || LANDING_PROGRESS_IMAGE
                            : item.mediaUrl
                        }
                        alt={item.title}
                        className="h-14 w-16 rounded-lg border border-[#E6DFD1] object-cover"
                      />
                      <div>
                        <p className="font-semibold text-[#183F32]">{item.title}</p>
                        <p className="text-[11px] text-[#65716B]">
                          {item.stage.toUpperCase()} · {item.serviceName} · {item.cemeteryName},{' '}
                          {item.city} · {item.completionDate}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-[#414B47]">
                          {item.approvedForPublic && item.published
                            ? 'Live on public website'
                            : item.approvedForPublic
                              ? 'Approved (Unpublished Draft)'
                              : 'Pending Public Approval'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleWorkPublish(item)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          item.published && item.approvedForPublic
                            ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                            : 'border-[#D8C7A2] bg-white text-[#414B47]'
                        }`}
                      >
                        {item.published && item.approvedForPublic ? 'Unpublish' : 'Approve & Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWpEditId(item.id);
                          setWpTitle(item.title);
                          setWpStage(item.stage);
                          setWpMediaType(item.mediaType);
                          setWpMediaUrl(item.mediaUrl);
                          setWpThumbUrl(item.thumbnailUrl || '');
                          setWpCaption(item.caption);
                          setWpServiceName(item.serviceName);
                          setWpCity(item.city);
                          setWpCemetery(item.cemeteryName);
                          setWpCompletionDate(item.completionDate);
                          setWpApproved(item.approvedForPublic);
                          setWpPublished(item.published);
                        }}
                        className="rounded-lg border border-[#E6DFD1] px-2.5 py-1 text-[11px] font-semibold text-[#183F32]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label="Delete gallery item"
                        onClick={async () => {
                          await deleteAdminWorkProgress(item.id, actor.uid, actor.email);
                          await loadCmsData();
                          onToast('Gallery item deleted.');
                        }}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CUSTOMER REVIEWS MODERATION */}
      {!loading && activeTab === 'reviews' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveReview}
            className="space-y-3 rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#183F32]">
                <MessageSquareQuote className="h-4 w-4" />
                {revEditId ? 'Edit Moderated Review' : 'Record & Moderate Customer Review'}
              </h3>
              {revEditId ? (
                <button
                  type="button"
                  onClick={resetReviewForm}
                  className="text-xs font-semibold text-[#65716B]"
                >
                  Cancel
                </button>
              ) : null}
            </div>
            <p className="text-[11px] text-[#65716B]">
              Only record genuine feedback received from verified customers with their permission for public display.
            </p>
            <div>
              <label className={ADMIN_LABEL_CLS}>Approved Display Name *</label>
              <input
                required
                maxLength={80}
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="e.g., S. Ahmed (London, UK)"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Star Rating (1–5)</label>
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className={ADMIN_INPUT_CLS}
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} Star{r > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Review Date</label>
                <input
                  type="date"
                  value={revDate}
                  onChange={(e) => setRevDate(e.target.value)}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Service Category</label>
              <select
                value={revCategory}
                onChange={(e) => setRevCategory(e.target.value)}
                className={ADMIN_INPUT_CLS}
              >
                {SERVICE_CATEGORIES.map((cat) => {
                  const val = `${cat.code}. ${cat.labelEn}`;
                  return (
                    <option key={cat.id} value={val}>
                      {val}
                    </option>
                  );
                })}
                {revCategory &&
                !SERVICE_CATEGORIES.some((c) => `${c.code}. ${c.labelEn}` === revCategory) ? (
                  <option value={revCategory}>{revCategory}</option>
                ) : null}
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Review Text *</label>
              <textarea
                required
                rows={4}
                maxLength={800}
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                placeholder="Verified customer review text..."
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div className="space-y-2 rounded-xl bg-[#F7F5EF] p-3 text-xs">
              <label className="flex items-center gap-2 font-medium text-[#183F32]">
                <input
                  type="checkbox"
                  checked={revApproved}
                  onChange={(e) => setRevApproved(e.target.checked)}
                />
                Verified genuine &amp; approved for public display
              </label>
              <label className="flex items-center gap-2 font-medium text-[#183F32]">
                <input
                  type="checkbox"
                  checked={revPublished}
                  onChange={(e) => setRevPublished(e.target.checked)}
                />
                Publish live on landing page
              </label>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#183F32] text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {revEditId ? 'Update Review' : 'Save Moderated Review'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5 lg:col-span-7">
            <h3 className="mb-3 text-sm font-bold text-[#183F32]">
              Customer Reviews Moderation Queue ({reviews.length})
            </h3>
            {reviews.length === 0 ? (
              <AdminEmptyState
                title="No customer reviews added yet"
                description="Once genuine customer reviews are moderated and published here, they will display automatically on the public landing page."
              />
            ) : (
              <div className="divide-y divide-[#E6DFD1]">
                {reviews.map((rev) => (
                  <div key={rev.id} className="space-y-2 py-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#183F32]">{rev.displayName}</span>
                        <span className="mx-2 text-[#65716B]">·</span>
                        <span className="text-[#65716B]">
                          {rev.serviceCategory} · {rev.reviewDate}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#183F32] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-[#183F32]" /> {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-[#414B47]">{rev.reviewText}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          rev.approvedForPublic && rev.published
                            ? 'bg-emerald-50 text-[#183F32]'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {rev.approvedForPublic && rev.published
                          ? 'Live on landing page'
                          : 'Pending Approval (Hidden from public)'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleReviewPublish(rev)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            rev.approvedForPublic && rev.published
                              ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                              : 'border-[#D8C7A2] bg-white text-[#414B47]'
                          }`}
                        >
                          {rev.approvedForPublic && rev.published ? 'Unpublish' : 'Approve & Publish'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRevEditId(rev.id);
                            setRevName(rev.displayName);
                            setRevRating(rev.rating);
                            setRevText(rev.reviewText);
                            setRevCategory(rev.serviceCategory);
                            setRevDate(rev.reviewDate);
                            setRevApproved(rev.approvedForPublic);
                            setRevPublished(rev.published);
                          }}
                          className="rounded-lg border border-[#E6DFD1] px-2.5 py-1 text-[11px] font-semibold text-[#183F32]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label="Delete review"
                          onClick={async () => {
                            await deleteAdminPublicReview(rev.id, actor.uid, actor.email);
                            await loadCmsData();
                            if (onReviewsChanged) await onReviewsChanged();
                            onToast('Review removed.');
                          }}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CONTACT & FOOTER SETTINGS + PUBLIC INQUIRIES */}
      {!loading && activeTab === 'contact_footer' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveConfig}
            className="space-y-4 rounded-2xl border border-[#E6DFD1] bg-white p-6"
          >
            <h3 className="text-sm font-bold text-[#183F32]">Contact &amp; Footer Settings</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>Contact Email</label>
                <input
                  type="email"
                  maxLength={180}
                  value={config.contactEmail}
                  onChange={(e) => setConfig({ ...config, contactEmail: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>WhatsApp Number</label>
                <input
                  maxLength={36}
                  value={config.contactWhatsapp}
                  onChange={(e) => setConfig({ ...config, contactWhatsapp: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Business City / Address</label>
                <input
                  maxLength={240}
                  value={config.contactAddress}
                  onChange={(e) => setConfig({ ...config, contactAddress: e.target.value })}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label className={ADMIN_LABEL_CLS}>Footer Description</label>
              <textarea
                rows={2}
                maxLength={400}
                value={config.footerDescription}
                onChange={(e) => setConfig({ ...config, footerDescription: e.target.value })}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className={ADMIN_LABEL_CLS}>Facebook URL</label>
                <input
                  maxLength={240}
                  value={config.socialFacebook}
                  onChange={(e) => setConfig({ ...config, socialFacebook: e.target.value })}
                  placeholder="https://facebook.com/..."
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Instagram URL</label>
                <input
                  maxLength={240}
                  value={config.socialInstagram}
                  onChange={(e) => setConfig({ ...config, socialInstagram: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>YouTube URL</label>
                <input
                  maxLength={240}
                  value={config.socialYoutube}
                  onChange={(e) => setConfig({ ...config, socialYoutube: e.target.value })}
                  placeholder="https://youtube.com/..."
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>LinkedIn URL</label>
                <input
                  maxLength={240}
                  value={config.socialLinkedin}
                  onChange={(e) => setConfig({ ...config, socialLinkedin: e.target.value })}
                  placeholder="https://linkedin.com/..."
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-[#E6DFD1] pt-4 md:grid-cols-2">
              <div>
                <label className={ADMIN_LABEL_CLS}>Privacy Policy URL (optional external link)</label>
                <input
                  maxLength={240}
                  value={config.privacyPolicyUrl}
                  onChange={(e) => setConfig({ ...config, privacyPolicyUrl: e.target.value })}
                  placeholder="Leave blank to use built-in policy viewer"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Terms &amp; Conditions URL</label>
                <input
                  maxLength={240}
                  value={config.termsUrl}
                  onChange={(e) => setConfig({ ...config, termsUrl: e.target.value })}
                  placeholder="Leave blank to use built-in policy viewer"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Service Provider Agreement URL</label>
                <input
                  maxLength={240}
                  value={config.providerAgreementUrl}
                  onChange={(e) => setConfig({ ...config, providerAgreementUrl: e.target.value })}
                  placeholder="Leave blank to use built-in policy viewer"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Cancellation &amp; Refund Policy URL</label>
                <input
                  maxLength={240}
                  value={config.cancellationPolicyUrl}
                  onChange={(e) =>
                    setConfig({ ...config, cancellationPolicyUrl: e.target.value })
                  }
                  placeholder="Leave blank to use built-in policy viewer"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>

            <div className="flex justify-end border-t border-[#E6DFD1] pt-4">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save Contact & Footer Settings'}
              </button>
            </div>
          </form>

          {/* Recent Public Website Inquiries */}
          <div className="rounded-2xl border border-[#E6DFD1] bg-white p-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[#183F32]">
              <Mail className="h-4 w-4" /> Recent Public Contact Form Inquiries ({inquiries.length})
            </h3>
            {inquiries.length === 0 ? (
              <p className="text-xs text-[#65716B]">
                Validated inquiries submitted through the public website contact form will appear here.
              </p>
            ) : (
              <div className="divide-y divide-[#E6DFD1] text-xs">
                {inquiries.slice(0, 20).map((inq) => (
                  <div key={inq.inquiryRef} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#183F32]">
                        {inq.fullName} ({inq.email})
                      </span>
                      <span className="font-mono text-[11px] text-[#65716B]">
                        {inq.inquiryRef} · {inq.topic}
                      </span>
                    </div>
                    <p className="mt-1 text-[#414B47]">{inq.message}</p>
                    {inq.phone ? (
                      <p className="mt-0.5 text-[11px] text-[#65716B]">Phone: {inq.phone}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: SEO SETTINGS */}
      {!loading && activeTab === 'seo' && (
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-2xl border border-[#E6DFD1] bg-white p-6"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#183F32]">
            <Search className="h-4 w-4" /> SEO, Open Graph &amp; Social Metadata Settings
          </h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className={ADMIN_LABEL_CLS}>Page Title (30–60 chars recommended)</label>
              <input
                maxLength={120}
                value={config.seoPageTitle}
                onChange={(e) => setConfig({ ...config, seoPageTitle: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Canonical URL (Optional)</label>
              <input
                maxLength={240}
                value={config.seoCanonicalUrl}
                onChange={(e) => setConfig({ ...config, seoCanonicalUrl: e.target.value })}
                placeholder="https://gravecare.pk/"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Meta Description (120–160 chars recommended)</label>
              <textarea
                rows={2}
                maxLength={240}
                value={config.seoMetaDescription}
                onChange={(e) => setConfig({ ...config, seoMetaDescription: e.target.value })}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Open Graph Title</label>
              <input
                maxLength={120}
                value={config.seoOgTitle}
                onChange={(e) => setConfig({ ...config, seoOgTitle: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Favicon URL (Optional)</label>
              <input
                maxLength={240}
                value={config.seoFaviconUrl}
                onChange={(e) => setConfig({ ...config, seoFaviconUrl: e.target.value })}
                placeholder="https://.../favicon.ico"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Open Graph / Social Sharing Description</label>
              <textarea
                rows={2}
                maxLength={240}
                value={config.seoOgDescription}
                onChange={(e) => setConfig({ ...config, seoOgDescription: e.target.value })}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Social Sharing Image (OG Image URL)</label>
              <input
                value={config.seoOgImageUrl}
                onChange={(e) => setConfig({ ...config, seoOgImageUrl: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
          </div>

          {/* Search Result Snippet Preview */}
          <div className="rounded-xl border border-[#E6DFD1] bg-[#F7F5EF] p-4">
            <p className="text-[11px] font-semibold text-[#65716B]">Search Result Preview</p>
            <p className="mt-1.5 text-sm font-semibold text-[#183F32]">
              {config.seoPageTitle || DEFAULT_PUBLIC_SITE_CONFIG.seoPageTitle}
            </p>
            <p className="text-[11px] text-[#65716B]">
              {config.seoCanonicalUrl || window.location.origin + '/'}
            </p>
            <p className="mt-1 text-xs text-[#414B47]">
              {config.seoMetaDescription || DEFAULT_PUBLIC_SITE_CONFIG.seoMetaDescription}
            </p>
          </div>

          <div className="flex justify-end border-t border-[#E6DFD1] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#183F32] px-5 py-2 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save SEO Settings'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
