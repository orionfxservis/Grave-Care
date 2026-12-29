import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  Lock,
  Plus,
  Power,
  Search,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AdminDashboardSnapshot,
  deleteAdminAdditionalCharge,
  deleteAdminService,
  importProposedServicesCatalog,
  importRecommendedAdditionalCharges,
  saveAdminAdditionalCharge,
  saveAdminService,
  updateAdminServiceQuickState,
} from '../lib/adminFirestoreService';
import {
  type AdditionalChargeConfig,
  type AdditionalChargePricingMode,
  CanonicalServiceCategory,
  getServiceCategoryLabel,
  normalizeServiceCategory,
  PROPOSED_CARE_SERVICES,
  RECOMMENDED_ADDITIONAL_CHARGES,
  SERVICE_CATEGORIES,
} from '../data/servicesCatalog';
import { CareService } from '../types/app';
import {
  ADMIN_INPUT_CLS,
  ADMIN_LABEL_CLS,
  AdminEmptyState,
  compressAdminImageFile,
  formatPkr,
  PRESET_ADMIN_IMAGES,
} from './adminUi';

interface AdminActor {
  uid: string;
  email: string;
}

const CATEGORY_LABELS: Record<CareService['category'], string> = {
  cleaning: 'A. Grave Cleaning & Maintenance',
  floral: 'B. Flowers & Arrangements',
  visiting: 'C. Visiting & Documentation',
  identification: 'D. Identification & Registration',
  restoration: 'E. Restoration & Special Care',
  packages: 'F. Subscription & Family Packages',
  care: 'A. Grave Cleaning & Maintenance',
  media: 'C. Visiting & Documentation',
  special: 'C. Visiting & Documentation',
};

export const AdminServicesSection: React.FC<{
  data: AdminDashboardSnapshot;
  actor: AdminActor;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ data, actor, onRefresh, onToast }) => {
  const [activeSubTab, setActiveSubTab] = useState<'services' | 'additional_charges'>('services');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CanonicalServiceCategory>('all');
  const [importingCatalog, setImportingCatalog] = useState(false);

  // Additional Charges management state
  const [importingCharges, setImportingCharges] = useState(false);
  const [showChargeForm, setShowChargeForm] = useState(false);
  const [editingCharge, setEditingCharge] = useState<AdditionalChargeConfig | null>(null);
  const [savingCharge, setSavingCharge] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    code: '',
    nameEn: '',
    nameUr: '',
    suggestedChargeLabel: '',
    pricingMode: 'range_pkr' as AdditionalChargePricingMode,
    amountPkr: 0,
    unitLabel: '',
    notesEn: '',
    active: true,
    displayOrder: 1,
  });

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CareService | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Dedicated modals
  const [priceModalService, setPriceModalService] = useState<CareService | null>(null);
  const [quickPrice, setQuickPrice] = useState(0);
  const [quickAddOn, setQuickAddOn] = useState(0);
  const [quickPriceReason, setQuickPriceReason] = useState('');

  const [previewService, setPreviewService] = useState<CareService | null>(null);
  const [previewLang, setPreviewLang] = useState<'en' | 'ur'>('en');
  const [previewMode, setPreviewMode] = useState<'card' | 'detail'>('card');

  const [form, setForm] = useState({
    serviceCode: '',
    category: 'cleaning' as CanonicalServiceCategory,
    titleEn: '',
    titleUr: '',
    shortEn: '',
    shortUr: '',
    descriptionEn: '',
    descriptionUr: '',
    durationMinutes: 40,
    pricePkr: 1000,
    additionalChargePkr: 0,
    availabilityStatus: 'available' as CareService['availabilityStatus'],
    publishStatus: 'published' as 'draft' | 'published',
    displayOrder: 1,
    imageUrl: PRESET_ADMIN_IMAGES[0].url,
    inclusionsText: '',
    priceChangeReason: '',
  });

  // Count how many existing bookings reference each service ID (for safe Delete guard)
  const bookingCountByServiceId = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of data.bookings) {
      for (const sid of b.serviceIds) {
        map.set(sid, (map.get(sid) || 0) + 1);
      }
    }
    return map;
  }, [data.bookings]);

  const missingProposedCount = useMemo(() => {
    const existingIds = new Set(data.services.map((s) => s.id));
    return PROPOSED_CARE_SERVICES.filter((s) => !existingIds.has(s.id)).length;
  }, [data.services]);

  const missingRecommendedChargesCount = useMemo(() => {
    const existingIds = new Set(data.additionalCharges.map((c) => c.id));
    return RECOMMENDED_ADDITIONAL_CHARGES.filter((c) => !existingIds.has(c.id)).length;
  }, [data.additionalCharges]);

  const displayedAdditionalCharges = useMemo(() => {
    return data.additionalCharges.length > 0
      ? data.additionalCharges
      : RECOMMENDED_ADDITIONAL_CHARGES;
  }, [data.additionalCharges]);

  const handleImportRecommendedCharges = async () => {
    if (!actor.uid) {
      onToast('Sign in with your verified Administrator account to import additional charges.');
      return;
    }
    setImportingCharges(true);
    try {
      const res = await importRecommendedAdditionalCharges({
        existingIds: data.additionalCharges.map((c) => c.id),
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(
        res.addedCount === 0
          ? 'All 7 recommended additional charges are already stored in Firestore.'
          : `Imported ${res.addedCount} recommended additional charges into Firestore.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not import additional charges.');
    } finally {
      setImportingCharges(false);
    }
  };

  const openNewCharge = () => {
    const nextOrder = displayedAdditionalCharges.length + 1;
    setEditingCharge(null);
    setChargeForm({
      code: `ADD-${String(nextOrder).padStart(2, '0')}`,
      nameEn: '',
      nameUr: '',
      suggestedChargeLabel: '',
      pricingMode: 'range_pkr',
      amountPkr: 0,
      unitLabel: 'per visit',
      notesEn: '',
      active: true,
      displayOrder: nextOrder,
    });
    setShowChargeForm(true);
  };

  const openEditCharge = (item: AdditionalChargeConfig) => {
    setEditingCharge(item);
    setChargeForm({
      code: item.code,
      nameEn: item.nameEn,
      nameUr: item.nameUr,
      suggestedChargeLabel: item.suggestedChargeLabel,
      pricingMode: item.pricingMode,
      amountPkr: item.amountPkr,
      unitLabel: item.unitLabel,
      notesEn: item.notesEn,
      active: item.active,
      displayOrder: item.displayOrder,
    });
    setShowChargeForm(true);
  };

  const handleSaveCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chargeForm.nameEn.trim() || !chargeForm.suggestedChargeLabel.trim()) {
      onToast('Additional item name and suggested charge label are required.');
      return;
    }
    setSavingCharge(true);
    try {
      await saveAdminAdditionalCharge({
        id: editingCharge?.id,
        code: chargeForm.code,
        nameEn: chargeForm.nameEn,
        nameUr: chargeForm.nameUr,
        suggestedChargeLabel: chargeForm.suggestedChargeLabel,
        pricingMode: chargeForm.pricingMode,
        amountPkr: Number(chargeForm.amountPkr) || 0,
        unitLabel: chargeForm.unitLabel,
        notesEn: chargeForm.notesEn,
        active: chargeForm.active,
        displayOrder: Number(chargeForm.displayOrder) || 1,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setShowChargeForm(false);
      onToast(`Saved additional charge "${chargeForm.nameEn}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save additional charge.');
    } finally {
      setSavingCharge(false);
    }
  };

  const handleToggleChargeActive = async (item: AdditionalChargeConfig) => {
    setSavingCharge(true);
    try {
      await saveAdminAdditionalCharge({
        id: item.id,
        code: item.code,
        nameEn: item.nameEn,
        nameUr: item.nameUr,
        suggestedChargeLabel: item.suggestedChargeLabel,
        pricingMode: item.pricingMode,
        amountPkr: item.amountPkr,
        unitLabel: item.unitLabel,
        notesEn: item.notesEn,
        active: !item.active,
        displayOrder: item.displayOrder,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(
        !item.active
          ? `Activated "${item.nameEn}" for transparent display.`
          : `Deactivated "${item.nameEn}".`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update charge status.');
    } finally {
      setSavingCharge(false);
    }
  };

  const handleDeleteCharge = async (item: AdditionalChargeConfig) => {
    if (data.additionalCharges.length === 0) {
      onToast('Import the recommended charges into Firestore first before deleting items.');
      return;
    }
    setSavingCharge(true);
    try {
      await deleteAdminAdditionalCharge(item.id, actor.uid, actor.email);
      await onRefresh();
      onToast(`Deleted additional charge "${item.nameEn}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to delete additional charge.');
    } finally {
      setSavingCharge(false);
    }
  };

  const handleImportProposedCatalog = async () => {
    if (!actor.uid) {
      onToast('Sign in with your verified Administrator account to import services into Firestore.');
      return;
    }
    setImportingCatalog(true);
    try {
      const res = await importProposedServicesCatalog({
        existingServiceIds: data.services.map((s) => s.id),
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      if (res.addedCount === 0) {
        onToast('All 31 proposed services are already present in Firestore.');
      } else {
        onToast(
          `Imported ${res.addedCount} proposed services into Firestore (${res.skippedCount} existing preserved).`,
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to import proposed services.');
    } finally {
      setImportingCatalog(false);
    }
  };

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.services]
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
      .filter((s) => {
        const pub = s.publishStatus || 'published';
        if (statusFilter !== 'all' && pub !== statusFilter) return false;
        if (categoryFilter !== 'all' && normalizeServiceCategory(s.category) !== categoryFilter) {
          return false;
        }
        if (!q) return true;
        return (
          s.serviceCode.toLowerCase().includes(q) ||
          s.titleEn.toLowerCase().includes(q) ||
          s.titleUr.toLowerCase().includes(q) ||
          s.shortEn.toLowerCase().includes(q) ||
          s.descriptionEn.toLowerCase().includes(q)
        );
      });
  }, [data.services, search, statusFilter, categoryFilter]);

  const summary = useMemo(() => {
    const published = data.services.filter((s) => (s.publishStatus || 'published') === 'published').length;
    const drafts = data.services.filter((s) => s.publishStatus === 'draft').length;
    const available = data.services.filter((s) => s.availabilityStatus !== 'unavailable').length;
    return { total: data.services.length, published, drafts, available };
  }, [data.services]);

  const openNew = () => {
    setEditing(null);
    setFormError('');
    const nextOrder = data.services.length + 1;
    setForm({
      serviceCode: `SRV-${String(nextOrder).padStart(2, '0')}`,
      category: 'cleaning',
      titleEn: '',
      titleUr: '',
      shortEn: '',
      shortUr: '',
      descriptionEn: '',
      descriptionUr: '',
      durationMinutes: 40,
      pricePkr: 1500,
      additionalChargePkr: 0,
      availabilityStatus: 'available',
      publishStatus: 'draft',
      displayOrder: nextOrder,
      imageUrl: PRESET_ADMIN_IMAGES[0].url,
      inclusionsText:
        'Full surface brushing & debris removal\nGentle water wash & tidy border\nTimestamped arrival & completion check-in',
      priceChangeReason: '',
    });
    setShowForm(true);
  };

  const openEdit = (srv: CareService) => {
    setEditing(srv);
    setFormError('');
    setForm({
      serviceCode: srv.serviceCode,
      category: normalizeServiceCategory(srv.category),
      titleEn: srv.titleEn,
      titleUr: srv.titleUr,
      shortEn: srv.shortEn || srv.descriptionEn.slice(0, 140),
      shortUr: srv.shortUr || srv.descriptionUr.slice(0, 140),
      descriptionEn: srv.descriptionEn || srv.shortEn,
      descriptionUr: srv.descriptionUr || srv.shortUr,
      durationMinutes: srv.durationMinutes,
      pricePkr: srv.pricePkr,
      additionalChargePkr: srv.additionalChargePkr,
      availabilityStatus: srv.availabilityStatus,
      publishStatus: srv.publishStatus || 'published',
      displayOrder: srv.displayOrder ?? 1,
      imageUrl: srv.imageUrl || PRESET_ADMIN_IMAGES[0].url,
      inclusionsText: srv.inclusionsEn.join('\n'),
      priceChangeReason: '',
    });
    setShowForm(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    try {
      const compressed = await compressAdminImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.titleEn.trim() || !form.shortEn.trim() || !form.descriptionEn.trim()) {
      setFormError('Service Name, Short Description, and Full Description are required.');
      return;
    }
    setSaving(true);
    try {
      const res = await saveAdminService({
        id: editing?.id,
        existingService: editing,
        serviceCode: form.serviceCode,
        category: form.category,
        titleEn: form.titleEn,
        titleUr: form.titleUr,
        shortEn: form.shortEn,
        shortUr: form.shortUr,
        descriptionEn: form.descriptionEn,
        descriptionUr: form.descriptionUr,
        durationMinutes: Number(form.durationMinutes),
        pricePkr: Number(form.pricePkr),
        additionalChargePkr: Number(form.additionalChargePkr),
        availabilityStatus: form.availabilityStatus,
        publishStatus: form.publishStatus,
        displayOrder: Number(form.displayOrder) || 1,
        imageUrl: form.imageUrl,
        inclusionsEn: form.inclusionsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        priceChangeReason: form.priceChangeReason,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setShowForm(false);
      onToast(
        res.priceChanged
          ? `Service saved as v${res.version}. New bookings use ${formatPkr(form.pricePkr)}; previously confirmed bookings keep their original price snapshot.`
          : form.publishStatus === 'published'
            ? `Service "${form.titleEn}" published to Firestore and synced live to the mobile app.`
            : `Service "${form.titleEn}" saved as Draft (hidden from customers until published).`,
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPriceSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!priceModalService) return;
    setSaving(true);
    try {
      const res = await saveAdminService({
        id: priceModalService.id,
        existingService: priceModalService,
        serviceCode: priceModalService.serviceCode,
        category: priceModalService.category,
        titleEn: priceModalService.titleEn,
        titleUr: priceModalService.titleUr,
        shortEn: priceModalService.shortEn,
        shortUr: priceModalService.shortUr,
        descriptionEn: priceModalService.descriptionEn,
        descriptionUr: priceModalService.descriptionUr,
        durationMinutes: priceModalService.durationMinutes,
        pricePkr: Number(quickPrice),
        additionalChargePkr: Number(quickAddOn),
        availabilityStatus: priceModalService.availabilityStatus,
        publishStatus: priceModalService.publishStatus || 'published',
        displayOrder: priceModalService.displayOrder ?? 1,
        imageUrl: priceModalService.imageUrl,
        inclusionsEn: priceModalService.inclusionsEn,
        priceChangeReason:
          quickPriceReason.trim() ||
          `Updated price from ${formatPkr(priceModalService.pricePkr)} to ${formatPkr(quickPrice)}`,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      setPriceModalService(null);
      onToast(
        `Updated "${priceModalService.titleEn}" to ${formatPkr(quickPrice)} (v${res.version}). Old bookings and invoices remain locked at their original price.`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (srv: CareService) => {
    setSaving(true);
    try {
      const next: CareService['availabilityStatus'] =
        srv.availabilityStatus === 'unavailable' ? 'available' : 'unavailable';
      await updateAdminServiceQuickState({
        service: srv,
        availabilityStatus: next,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(
        next === 'available'
          ? `Activated "${srv.titleEn}" for customer bookings.`
          : `Deactivated "${srv.titleEn}" (marked Unavailable).`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (srv: CareService) => {
    setSaving(true);
    try {
      const current = srv.publishStatus || 'published';
      const next: 'draft' | 'published' = current === 'published' ? 'draft' : 'published';
      await updateAdminServiceQuickState({
        service: srv,
        publishStatus: next,
        adminUid: actor.uid,
        adminEmail: actor.email,
      });
      await onRefresh();
      onToast(
        next === 'published'
          ? `Published "${srv.titleEn}" — now visible live in the customer mobile app.`
          : `Unpublished "${srv.titleEn}" (moved to Draft — hidden from customers).`,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (srv: CareService) => {
    const refCount = bookingCountByServiceId.get(srv.id) || 0;
    if (refCount > 0) {
      onToast(
        `Blocked deletion: "${srv.titleEn}" is referenced by ${refCount} existing booking(s). Unpublish or Deactivate it instead to preserve historical invoices.`,
      );
      return;
    }
    setSaving(true);
    try {
      await deleteAdminService(srv.id, refCount, actor.uid, actor.email);
      await onRefresh();
      onToast(`Deleted unreferenced service "${srv.titleEn}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete service.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation: Service Catalog vs Separate Additional Charges */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-[#E6DFD1] bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('services')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'services'
                ? 'bg-[#183F32] text-[#F7F5EF]'
                : 'text-[#414B47] hover:bg-[#F7F5EF] hover:text-[#183F32]'
            }`}
          >
            Service Catalog ({data.services.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('additional_charges')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeSubTab === 'additional_charges'
                ? 'bg-[#183F32] text-[#F7F5EF]'
                : 'text-[#414B47] hover:bg-[#F7F5EF] hover:text-[#183F32]'
            }`}
          >
            Additional Charges ({displayedAdditionalCharges.length})
          </button>
        </div>
        {activeSubTab === 'additional_charges' ? (
          <p className="text-[11px] text-[#65716B]">
            Configured separately here rather than hidden inside base service prices.
          </p>
        ) : null}
      </div>

      {activeSubTab === 'additional_charges' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
            <div>
              <h3 className="text-sm font-bold text-[#183F32]">
                Additional Charges &amp; Quotation Items
              </h3>
              <p className="mt-0.5 text-xs text-[#65716B]">
                Manage optional add-ons, distance-based travel, and separately quoted repair or nameplate material costs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {missingRecommendedChargesCount > 0 ? (
                <button
                  type="button"
                  disabled={importingCharges}
                  onClick={handleImportRecommendedCharges}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#EFE8D8]/70 px-3.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {importingCharges
                    ? 'Importing…'
                    : `Import ${missingRecommendedChargesCount} Recommended Charges`}
                </button>
              ) : null}
              <button
                type="button"
                onClick={openNewCharge}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#183F32] px-3.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
              >
                <Plus className="h-4 w-4" /> Add Charge Item
              </button>
            </div>
          </div>

          {showChargeForm ? (
            <form
              onSubmit={handleSaveCharge}
              className="rounded-2xl border border-[#D8C7A2] bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex items-center justify-between border-b border-[#E6DFD1] pb-3">
                <h4 className="text-sm font-bold text-[#183F32]">
                  {editingCharge ? `Edit Additional Charge — ${editingCharge.nameEn}` : 'Add Additional Charge'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowChargeForm(false)}
                  className="text-[#65716B] hover:text-[#183F32]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
                <div>
                  <label className={ADMIN_LABEL_CLS}>Code</label>
                  <input
                    required
                    value={chargeForm.code}
                    onChange={(e) => setChargeForm({ ...chargeForm, code: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Additional Item (English)</label>
                  <input
                    required
                    value={chargeForm.nameEn}
                    onChange={(e) => setChargeForm({ ...chargeForm, nameEn: e.target.value })}
                    placeholder="e.g. Additional grave at the same cemetery"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Display Order</label>
                  <input
                    type="number"
                    min={1}
                    value={chargeForm.displayOrder}
                    onChange={(e) =>
                      setChargeForm({ ...chargeForm, displayOrder: Number(e.target.value) || 1 })
                    }
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Suggested Charge Display Label</label>
                  <input
                    required
                    value={chargeForm.suggestedChargeLabel}
                    onChange={(e) =>
                      setChargeForm({ ...chargeForm, suggestedChargeLabel: e.target.value })
                    }
                    placeholder="e.g. Rs. 400–700 per visit or Quotation before work"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Pricing Type</label>
                  <select
                    value={chargeForm.pricingMode}
                    onChange={(e) =>
                      setChargeForm({
                        ...chargeForm,
                        pricingMode: e.target.value as AdditionalChargePricingMode,
                      })
                    }
                    className={ADMIN_INPUT_CLS}
                  >
                    <option value="range_pkr">PKR Range</option>
                    <option value="fixed_pkr">Fixed PKR</option>
                    <option value="distance_based">Based on actual distance</option>
                    <option value="actual_cost_with_approval">Actual cost with approval</option>
                    <option value="quotation_before_work">Quotation before work</option>
                  </select>
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Default Amount (PKR, 0 if quoted)</label>
                  <input
                    type="number"
                    min={0}
                    value={chargeForm.amountPkr}
                    onChange={(e) =>
                      setChargeForm({ ...chargeForm, amountPkr: Number(e.target.value) || 0 })
                    }
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={ADMIN_LABEL_CLS}>Billing Unit / Note</label>
                  <input
                    value={chargeForm.notesEn}
                    onChange={(e) => setChargeForm({ ...chargeForm, notesEn: e.target.value })}
                    placeholder="Short transparent explanation shown to customers"
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className={ADMIN_LABEL_CLS}>Urdu Name (Optional)</label>
                  <input
                    dir="rtl"
                    value={chargeForm.nameUr}
                    onChange={(e) => setChargeForm({ ...chargeForm, nameUr: e.target.value })}
                    className={ADMIN_INPUT_CLS}
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#183F32]">
                    <input
                      type="checkbox"
                      checked={chargeForm.active}
                      onChange={(e) => setChargeForm({ ...chargeForm, active: e.target.checked })}
                      className="h-4 w-4 rounded border-[#D8C7A2] text-[#183F32]"
                    />
                    Active &amp; visible publicly
                  </label>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-[#E6DFD1] pt-3">
                <button
                  type="button"
                  onClick={() => setShowChargeForm(false)}
                  className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCharge}
                  className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
                >
                  {savingCharge ? 'Saving…' : 'Save Additional Charge'}
                </button>
              </div>
            </form>
          ) : null}

          <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[10.5px] font-semibold uppercase tracking-wide text-[#65716B]">
                    <th className="px-3.5 py-3">Code</th>
                    <th className="px-3.5 py-3">Additional Item</th>
                    <th className="px-3.5 py-3">Suggested Charge</th>
                    <th className="px-3.5 py-3">Pricing Mode</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DFD1]/70">
                  {displayedAdditionalCharges.map((item) => (
                    <tr key={item.id} className="align-top hover:bg-[#F7F5EF]/60">
                      <td className="px-3.5 py-3 font-mono font-semibold text-[#183F32]">
                        {item.code}
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-semibold text-[#1F2623]">{item.nameEn}</p>
                        {item.notesEn ? (
                          <p className="mt-0.5 text-[11px] text-[#65716B]">{item.notesEn}</p>
                        ) : null}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap font-semibold text-[#183F32] tabular-nums">
                        {item.suggestedChargeLabel}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap text-[#414B47]">
                        {item.pricingMode === 'range_pkr'
                          ? 'PKR Range'
                          : item.pricingMode === 'fixed_pkr'
                            ? 'Fixed PKR'
                            : item.pricingMode === 'distance_based'
                              ? 'Distance-based'
                              : item.pricingMode === 'actual_cost_with_approval'
                                ? 'Actual cost + approval'
                                : 'Quotation before work'}
                      </td>
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                            item.active
                              ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                              : 'border-[#E6DFD1] bg-[#F7F5EF] text-[#65716B]'
                          }`}
                        >
                          {item.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditCharge(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#1F2623] hover:border-[#183F32]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={savingCharge}
                            onClick={() => handleToggleChargeActive(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#414B47] hover:border-[#183F32]"
                          >
                            <Power className="h-3 w-3" /> {item.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            disabled={savingCharge || data.additionalCharges.length === 0}
                            onClick={() => handleDeleteCharge(item)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-45"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* Top KPI & Sync Banner */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Total Services</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Published (Live on Mobile)</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">{summary.published}</p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Drafts (Hidden)</p>
          <p className="mt-1 text-xl font-bold text-[#B68D40] tabular-nums">{summary.drafts}</p>
        </div>
        <div className="rounded-xl border border-[#E6DFD1] bg-white p-3.5">
          <p className="text-[11px] font-medium text-[#65716B]">Available for Booking</p>
          <p className="mt-1 text-xl font-bold text-[#183F32] tabular-nums">{summary.available}</p>
        </div>
      </div>

      {/* Price Snapshot & Sync Info + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DFD1] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#65716B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search service ID, name, description..."
              className="h-9 w-full rounded-lg border border-[#E6DFD1] bg-[#F7F5EF]/60 pl-9 pr-3 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CanonicalServiceCategory)}
            className="h-9 rounded-lg border border-[#E6DFD1] bg-white px-2.5 text-xs font-medium text-[#1F2623] focus:border-[#183F32] focus:outline-none"
          >
            <option value="all">All Categories (A–F)</option>
            {SERVICE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.code}. {cat.labelEn}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            className="h-9 rounded-lg border border-[#E6DFD1] bg-white px-2.5 text-xs font-medium text-[#1F2623] focus:border-[#183F32] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingProposedCount > 0 ? (
            <button
              type="button"
              disabled={importingCatalog}
              onClick={handleImportProposedCatalog}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#EFE8D8]/70 px-3.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {importingCatalog
                ? 'Importing Catalog…'
                : `Import ${missingProposedCount} Proposed Services`}
            </button>
          ) : null}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#183F32] px-3.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
          >
            <Plus className="h-4 w-4" /> Add New Service
          </button>
        </div>
      </div>

      {/* Price Versioning & Snapshot Guarantee Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#D8C7A2] bg-[#EFE8D8]/60 px-4 py-2.5 text-xs text-[#183F32]">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          <span className="font-semibold">Service Versioning & Price Snapshots Active:</span>{' '}
          Updating and publishing a service price immediately updates the Customer Mobile App for
          new bookings while incrementing the service version. Previously confirmed bookings and
          invoices permanently retain their original price snapshot.
        </p>
      </div>

      {/* Create / Edit Service Form */}
      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#D8C7A2] bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between border-b border-[#E6DFD1] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#183F32]">
                {editing ? `Edit Service — ${editing.titleEn} (v${editing.version || 1})` : 'Add New Service'}
              </h3>
              <p className="text-[11px] text-[#65716B]">
                Complete service catalog fields synchronized to the Customer Mobile App upon publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-[#65716B] hover:text-[#183F32]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError ? (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-4">
            <div>
              <label className={ADMIN_LABEL_CLS}>Service ID (Automatic)</label>
              <input
                required
                value={form.serviceCode}
                onChange={(e) => setForm({ ...form, serviceCode: e.target.value })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Category</label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as CanonicalServiceCategory })
                }
                className={ADMIN_INPUT_CLS}
              >
                {SERVICE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.code}. {cat.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Availability</label>
              <select
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availabilityStatus: e.target.value as CareService['availabilityStatus'],
                  })
                }
                className={ADMIN_INPUT_CLS}
              >
                <option value="available">Available</option>
                <option value="seasonal">Seasonal</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Status (Draft / Published)</label>
              <select
                value={form.publishStatus}
                onChange={(e) =>
                  setForm({ ...form, publishStatus: e.target.value as 'draft' | 'published' })
                }
                className={ADMIN_INPUT_CLS}
              >
                <option value="draft">Draft (Not visible in mobile app)</option>
                <option value="published">Published (Live in mobile app)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Service Name (English)</label>
              <input
                required
                value={form.titleEn}
                onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                placeholder="e.g. Grave Cleaning"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Service Name (Urdu)</label>
              <input
                value={form.titleUr}
                onChange={(e) => setForm({ ...form, titleUr: e.target.value })}
                placeholder="قبر کی صفائی"
                dir="rtl"
                className={ADMIN_INPUT_CLS}
              />
            </div>

            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Short Description (English)</label>
              <input
                required
                maxLength={200}
                value={form.shortEn}
                onChange={(e) => setForm({ ...form, shortEn: e.target.value })}
                placeholder="Brief summary shown on mobile service cards"
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Short Description (Urdu)</label>
              <input
                maxLength={200}
                dir="rtl"
                value={form.shortUr}
                onChange={(e) => setForm({ ...form, shortUr: e.target.value })}
                placeholder="مختصر تفصیل"
                className={ADMIN_INPUT_CLS}
              />
            </div>

            <div>
              <label className={ADMIN_LABEL_CLS}>Price (PKR)</label>
              <input
                required
                type="number"
                min={0}
                value={form.pricePkr}
                onChange={(e) => setForm({ ...form, pricePkr: Number(e.target.value) })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Add-On Charge (PKR)</label>
              <input
                type="number"
                min={0}
                value={form.additionalChargePkr}
                onChange={(e) => setForm({ ...form, additionalChargePkr: Number(e.target.value) })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Estimated Duration (Mins)</label>
              <input
                required
                type="number"
                min={10}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className={ADMIN_INPUT_CLS}
              />
            </div>
            <div>
              <label className={ADMIN_LABEL_CLS}>Display Order</label>
              <input
                required
                type="number"
                min={1}
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                className={ADMIN_INPUT_CLS}
              />
            </div>

            {editing && editing.pricePkr !== Number(form.pricePkr) ? (
              <div className="md:col-span-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                <p className="font-semibold">
                  Price Version Increment: {formatPkr(editing.pricePkr)} → {formatPkr(form.pricePkr)}{' '}
                  (creates v{(editing.version || 1) + 1})
                </p>
                <p className="mt-0.5 text-[11px] text-amber-900">
                  Existing bookings and invoices will remain frozen at {formatPkr(editing.pricePkr)}.
                </p>
                <input
                  value={form.priceChangeReason}
                  onChange={(e) => setForm({ ...form, priceChangeReason: e.target.value })}
                  placeholder="Optional reason for price update (stored in version history)..."
                  className="mt-2 h-8 w-full rounded-lg border border-amber-300 bg-white px-2.5 text-xs text-[#1F2623] focus:outline-none"
                />
              </div>
            ) : null}

            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Full Description (English)</label>
              <textarea
                required
                rows={3}
                value={form.descriptionEn}
                onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                placeholder="Complete service details shown on the mobile Service Details page"
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Full Description (Urdu)</label>
              <textarea
                rows={3}
                dir="rtl"
                value={form.descriptionUr}
                onChange={(e) => setForm({ ...form, descriptionUr: e.target.value })}
                placeholder="مکمل سروس کی تفصیلات"
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Included Features (1 per line)</label>
              <textarea
                rows={3}
                value={form.inclusionsText}
                onChange={(e) => setForm({ ...form, inclusionsText: e.target.value })}
                className="w-full rounded-lg border border-[#E6DFD1] p-2.5 text-xs text-[#1F2623] focus:border-[#183F32] focus:outline-none"
              />
            </div>

            {/* Service Image Upload */}
            <div className="md:col-span-2">
              <label className={ADMIN_LABEL_CLS}>Service Image (Upload or Select Preset)</label>
              <div className="flex flex-wrap items-start gap-3 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/60 p-3">
                <img
                  src={form.imageUrl}
                  alt="Service preview"
                  className="h-20 w-28 shrink-0 rounded-lg border border-[#E6DFD1] object-cover"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#183F32] px-2.5 py-1.5 text-[11px] font-semibold text-[#F7F5EF] hover:bg-[#112D23]"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload Image
                    </button>
                    <span className="text-[10px] text-[#65716B]">JPG/PNG/WebP · auto-optimized</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_ADMIN_IMAGES.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, imageUrl: preset.url }))}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                          form.imageUrl === preset.url
                            ? 'border-[#183F32] bg-[#183F32] text-[#F7F5EF]'
                            : 'border-[#E6DFD1] bg-white text-[#414B47] hover:border-[#183F32]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DFD1] pt-3">
            <button
              type="button"
              onClick={() =>
                setPreviewService({
                  id: editing?.id || 'preview',
                  serviceCode: form.serviceCode || 'SRV-PREVIEW',
                  category: form.category,
                  titleEn: form.titleEn || 'Service Preview',
                  titleUr: form.titleUr || form.titleEn || 'سروس کا پیش نظارہ',
                  shortEn: form.shortEn || 'Short description preview',
                  shortUr: form.shortUr || form.shortEn || 'مختصر تفصیل',
                  descriptionEn: form.descriptionEn || 'Full description preview',
                  descriptionUr: form.descriptionUr || form.descriptionEn || 'مکمل تفصیل',
                  inclusionsEn: form.inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
                  inclusionsUr: form.inclusionsText.split('\n').map((s) => s.trim()).filter(Boolean),
                  durationMinutes: Number(form.durationMinutes) || 40,
                  pricePkr: Number(form.pricePkr) || 0,
                  currency: 'PKR',
                  availabilityStatus: form.availabilityStatus,
                  publishStatus: form.publishStatus,
                  displayOrder: Number(form.displayOrder) || 1,
                  version: editing?.version || 1,
                  additionalChargePkr: Number(form.additionalChargePkr) || 0,
                  samplePricing: false,
                  imageUrl: form.imageUrl,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C7A2] bg-[#F7F5EF] px-3 py-1.5 text-xs font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
            >
              <Smartphone className="h-3.5 w-3.5" /> Preview Mobile Display
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : form.publishStatus === 'published'
                    ? 'Save & Publish Service'
                    : 'Save as Draft'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Service Management Table */}
      {filteredServices.length === 0 ? (
        <AdminEmptyState
          title="No services found"
          description="Add a new grave care service or adjust your filters to manage services displayed in the mobile app."
          action={
            <button
              type="button"
              onClick={openNew}
              className="rounded-lg bg-[#183F32] px-3.5 py-2 text-xs font-semibold text-[#F7F5EF]"
            >
              Add First Service
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E6DFD1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DFD1] bg-[#F7F5EF] text-[10.5px] font-semibold uppercase tracking-wide text-[#65716B]">
                  <th className="px-3 py-3">Order</th>
                  <th className="px-3 py-3">Service ID</th>
                  <th className="px-3 py-3">Image</th>
                  <th className="px-3 py-3">Service Name & Category</th>
                  <th className="px-3 py-3">Short & Full Description</th>
                  <th className="px-3 py-3">Price (Version)</th>
                  <th className="px-3 py-3">Duration</th>
                  <th className="px-3 py-3">Availability</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD1]/70">
                {filteredServices.map((srv) => {
                  const pubStatus = srv.publishStatus || 'published';
                  const refCount = bookingCountByServiceId.get(srv.id) || 0;
                  return (
                    <tr key={srv.id} className="align-top hover:bg-[#F7F5EF]/60">
                      <td className="px-3 py-3 font-mono font-semibold text-[#183F32] tabular-nums">
                        #{srv.displayOrder ?? 1}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-mono font-semibold text-[#1F2623]">{srv.serviceCode}</p>
                        {refCount > 0 ? (
                          <span className="mt-1 inline-block rounded bg-[#EFE8D8] px-1.5 py-0.5 text-[10px] font-medium text-[#183F32]">
                            {refCount} booking(s)
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        {srv.imageUrl ? (
                          <img
                            src={srv.imageUrl}
                            alt={srv.titleEn}
                            className="h-11 w-16 rounded-lg border border-[#E6DFD1] object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-16 items-center justify-center rounded-lg border border-[#E6DFD1] bg-[#F7F5EF] text-[#65716B]">
                            <ImageIcon className="h-4 w-4" />
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-[#1F2623]">{srv.titleEn}</p>
                        {srv.titleUr ? (
                          <p className="text-[11px] text-[#65716B]" dir="rtl">
                            {srv.titleUr}
                          </p>
                        ) : null}
                        <span className="mt-1 inline-block rounded bg-[#F7F5EF] px-1.5 py-0.5 text-[10px] font-medium text-[#414B47]">
                          {CATEGORY_LABELS[srv.category] || getServiceCategoryLabel(srv.category)}
                        </span>
                      </td>
                      <td className="max-w-[260px] px-3 py-3">
                        <p className="font-medium text-[#1F2623] line-clamp-1">{srv.shortEn}</p>
                        <p className="mt-0.5 text-[11px] text-[#65716B] line-clamp-2">
                          {srv.descriptionEn}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <p className="font-bold text-[#183F32] tabular-nums">
                          {formatPkr(srv.pricePkr)}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[#65716B]">
                          <span className="rounded bg-[#EFE8D8] px-1.5 py-0.5 font-mono font-semibold text-[#183F32]">
                            v{srv.version || 1}
                          </span>
                          {srv.additionalChargePkr > 0 ? (
                            <span>+{formatPkr(srv.additionalChargePkr)}</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[#414B47] tabular-nums">
                        {srv.durationMinutes} min
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                            srv.availabilityStatus === 'available'
                              ? 'border-emerald-200 bg-emerald-50 text-[#183F32]'
                              : srv.availabilityStatus === 'seasonal'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-rose-200 bg-rose-50 text-rose-800'
                          }`}
                        >
                          {srv.availabilityStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-semibold capitalize ${
                            pubStatus === 'published'
                              ? 'border-[#183F32]/25 bg-[#183F32] text-[#F7F5EF]'
                              : 'border-[#D8C7A2] bg-[#EFE8D8] text-[#183F32]'
                          }`}
                        >
                          {pubStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            title="Preview Mobile Display"
                            onClick={() => {
                              setPreviewService(srv);
                              setPreviewLang('en');
                              setPreviewMode('card');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D8C7A2] bg-[#F7F5EF] px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                          >
                            <Smartphone className="h-3 w-3" /> Preview
                          </button>
                          <button
                            type="button"
                            title="Change Price & View Version History"
                            onClick={() => {
                              setPriceModalService(srv);
                              setQuickPrice(srv.pricePkr);
                              setQuickAddOn(srv.additionalChargePkr);
                              setQuickPriceReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:border-[#183F32]"
                          >
                            <DollarSign className="h-3 w-3" /> Price
                          </button>
                          <button
                            type="button"
                            title="Edit Service"
                            onClick={() => openEdit(srv)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#1F2623] hover:border-[#183F32]"
                          >
                            <Edit3 className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            title={srv.availabilityStatus === 'unavailable' ? 'Activate' : 'Deactivate'}
                            onClick={() => handleToggleAvailability(srv)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#414B47] hover:border-[#183F32]"
                          >
                            <Power className="h-3 w-3" />
                            {srv.availabilityStatus === 'unavailable' ? 'Activate' : 'Deactivate'}
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            title={pubStatus === 'published' ? 'Unpublish (Move to Draft)' : 'Publish to Mobile App'}
                            onClick={() => handleTogglePublish(srv)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E6DFD1] bg-white px-2 py-1 text-[11px] font-semibold text-[#183F32] hover:bg-[#EFE8D8]"
                          >
                            {pubStatus === 'published' ? (
                              <>
                                <EyeOff className="h-3 w-3" /> Unpublish
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" /> Publish
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={saving || refCount > 0}
                            title={
                              refCount > 0
                                ? `Cannot delete: used in ${refCount} booking(s)`
                                : 'Delete unreferenced service'
                            }
                            onClick={() => handleDelete(srv)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick Change Price & Version History Modal */}
      {priceModalService ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/45 p-4">
          <form
            onSubmit={handleQuickPriceSave}
            className="w-full max-w-lg rounded-2xl border border-[#E6DFD1] bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#183F32]">
                  Change Service Price — {priceModalService.titleEn}
                </h3>
                <p className="text-xs text-[#65716B]">
                  Current Version: v{priceModalService.version || 1} · Current Price:{' '}
                  {formatPkr(priceModalService.pricePkr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPriceModalService(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-[#D8C7A2] bg-[#F7F5EF] p-3 text-[11px] text-[#183F32]">
              <p className="font-semibold">Price Snapshot Protection:</p>
              <p className="mt-0.5 text-[#414B47]">
                Updating the price increments this service to v{(priceModalService.version || 1) + 1}{' '}
                and syncs the new rate to the mobile app immediately. Previously confirmed bookings
                and invoices retain their original price snapshot and are never altered.
              </p>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className={ADMIN_LABEL_CLS}>New Price (PKR)</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={quickPrice}
                  onChange={(e) => setQuickPrice(Number(e.target.value))}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div>
                <label className={ADMIN_LABEL_CLS}>Additional Charge (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={quickAddOn}
                  onChange={(e) => setQuickAddOn(Number(e.target.value))}
                  className={ADMIN_INPUT_CLS}
                />
              </div>
              <div className="col-span-2">
                <label className={ADMIN_LABEL_CLS}>Price Update Reason (Audit Trail)</label>
                <input
                  value={quickPriceReason}
                  onChange={(e) => setQuickPriceReason(e.target.value)}
                  placeholder="e.g. Revised seasonal material & floral charges"
                  className={ADMIN_INPUT_CLS}
                />
              </div>
            </div>

            {priceModalService.priceHistory && priceModalService.priceHistory.length > 0 ? (
              <div className="mt-4 rounded-xl border border-[#E6DFD1] bg-[#F7F5EF]/70 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#183F32]">
                  <History className="h-3.5 w-3.5" /> Version & Price History
                </p>
                <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto text-[11px]">
                  {priceModalService.priceHistory.map((h, i) => (
                    <div
                      key={`${h.version}-${i}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#183F32]">v{h.version}</span>{' '}
                        <span className="font-semibold text-[#1F2623]">
                          {formatPkr(h.pricePkr)}
                        </span>
                        {h.reason ? <p className="text-[10px] text-[#65716B]">{h.reason}</p> : null}
                      </div>
                      <span className="shrink-0 text-[10px] text-[#65716B]">{h.changedAt}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPriceModalService(null)}
                className="rounded-lg border border-[#E6DFD1] px-3 py-1.5 text-xs font-semibold text-[#414B47]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#183F32] px-4 py-1.5 text-xs font-semibold text-[#F7F5EF] hover:bg-[#112D23] disabled:opacity-50"
              >
                {saving ? 'Updating...' : 'Save New Price & Sync'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Mobile Display Preview Modal */}
      {previewService ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112D23]/55 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DFD1] bg-[#F7F5EF] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[#183F32]" />
                <h3 className="text-sm font-bold text-[#183F32]">Mobile App Display Preview</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewService(null)}
                className="text-[#65716B] hover:text-[#183F32]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex rounded-lg border border-[#E6DFD1] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPreviewMode('card')}
                  className={`rounded-md px-2.5 py-1 ${
                    previewMode === 'card' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                  }`}
                >
                  Catalog Card
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('detail')}
                  className={`rounded-md px-2.5 py-1 ${
                    previewMode === 'detail' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                  }`}
                >
                  Details Screen
                </button>
              </div>
              <div className="flex rounded-lg border border-[#E6DFD1] bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPreviewLang('en')}
                  className={`rounded-md px-2.5 py-1 ${
                    previewLang === 'en' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLang('ur')}
                  className={`rounded-md px-2.5 py-1 ${
                    previewLang === 'ur' ? 'bg-[#183F32] text-[#F7F5EF]' : 'text-[#414B47]'
                  }`}
                >
                  اردو RTL
                </button>
              </div>
            </div>

            {/* Simulated Mobile Viewport */}
            <div
              dir={previewLang === 'ur' ? 'rtl' : 'ltr'}
              className="mx-auto max-w-[340px] overflow-hidden rounded-[24px] border-4 border-[#183F32] bg-[#F7F5EF] shadow-lg"
            >
              <div className="flex items-center justify-between bg-[#183F32] px-4 py-2.5 text-[11px] font-semibold text-[#F7F5EF]">
                <span>{previewLang === 'en' ? 'Grave Care' : 'گریو کیئر'}</span>
                <span className="text-[#D8C7A2]">
                  {previewService.publishStatus === 'draft' ? 'DRAFT PREVIEW' : 'LIVE VIEW'}
                </span>
              </div>
              <div className="max-h-[430px] overflow-y-auto p-3.5">
                <div className="overflow-hidden rounded-xl border border-[#E6DFD1] bg-white">
                  <div className="aspect-[16/9] bg-[#EFE8D8]">
                    <img
                      src={previewService.imageUrl}
                      alt={previewService.titleEn}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span dir="ltr" className="font-mono text-[#65716B]">
                        {previewService.serviceCode} · v{previewService.version || 1}
                      </span>
                      <span
                        className={`font-semibold ${
                          previewService.availabilityStatus === 'unavailable'
                            ? 'text-[#9E2A2B]'
                            : 'text-[#183F32]'
                        }`}
                      >
                        {previewService.availabilityStatus === 'unavailable'
                          ? previewLang === 'en'
                            ? 'Unavailable'
                            : 'غیر دستیاب'
                          : previewLang === 'en'
                            ? 'Available'
                            : 'دستیاب'}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-[14px] font-semibold text-[#1F2623]">
                        {previewLang === 'en'
                          ? previewService.titleEn
                          : previewService.titleUr || previewService.titleEn}
                      </h4>
                      <span dir="ltr" className="shrink-0 text-xs font-bold text-[#183F32] tabular-nums">
                        {formatPkr(previewService.pricePkr)}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#414B47]">
                      {previewMode === 'card'
                        ? previewLang === 'en'
                          ? previewService.shortEn
                          : previewService.shortUr || previewService.shortEn
                        : previewLang === 'en'
                          ? previewService.descriptionEn
                          : previewService.descriptionUr || previewService.descriptionEn}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#65716B]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="h-3 w-3" /> {previewService.durationMinutes}{' '}
                        {previewLang === 'en' ? 'min' : 'منٹ'}
                      </span>
                      {previewService.additionalChargePkr > 0 ? (
                        <span>+{formatPkr(previewService.additionalChargePkr)}</span>
                      ) : null}
                    </div>
                    {previewService.inclusionsEn.length > 0 ? (
                      <ul className="space-y-1 border-t border-[#EFE8D8] pt-2">
                        {(previewMode === 'card'
                          ? previewService.inclusionsEn.slice(0, 2)
                          : previewService.inclusionsEn
                        ).map((inc, idx) => (
                          <li key={idx} className="flex items-start gap-1.5 text-[11px] text-[#414B47]">
                            <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#183F32]" />
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="pt-2">
                      <div className="flex h-9 items-center justify-center rounded-lg bg-[#183F32] text-xs font-semibold text-[#F7F5EF]">
                        {previewLang === 'en' ? 'Book a Service' : 'سروس بک کریں'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
        </>
      )}
    </div>
  );
};
