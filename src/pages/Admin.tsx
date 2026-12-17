import { useEffect, useState } from "react";
import { useNavigate, Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import NotificationBell from "@/components/admin/NotificationBell";
import SubmissionActionAlerts from "@/components/admin/SubmissionActionAlerts";
import OverdueAppointmentAlerts from "@/components/admin/OverdueAppointmentAlerts";
import ChatPage from "@/components/admin/chat/ChatPage";
import { Menu } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import HeroAdd from "@/components/admin/HeroAdd";
import HeroList from "@/components/admin/HeroList";
import HeroImagesAdd from "@/components/admin/HeroImagesAdd";
import HeroImagesList from "@/components/admin/HeroImagesList";
import ServicesAdd from "@/components/admin/ServicesAdd";
import ServicesList from "@/components/admin/ServicesList";
import ServiceTermsAdd from "@/components/admin/ServiceTermsAdd";
import ServiceTermsList from "@/components/admin/ServiceTermsList";
import CompaniesAdd from "@/components/admin/CompaniesAdd";
import ActiveCompaniesList from "@/components/admin/ActiveCompaniesList";
import DeactiveCompaniesList from "@/components/admin/DeactiveCompaniesList";
import CompanyView from "@/components/admin/CompanyView";
import VendorsAdd from "@/components/admin/VendorsAdd";
import VendorsList from "@/components/admin/VendorsList";
import { EmployeesAdmin } from "@/components/admin/EmployeesAdmin";
import CitiesImport from "@/components/admin/CitiesImport";
import BusinessImport from "@/components/admin/BusinessImport";
import HvacKeywords from "@/components/admin/pagebuilder/HvacKeywords";
import NegativeKeywords from "@/components/admin/pagebuilder/NegativeKeywords";
import HvacParts from "@/components/admin/pagebuilder/HvacParts";
import EquipmentBrands from "@/components/admin/pagebuilder/EquipmentBrands";
import PlumbingBrands from "@/components/admin/pagebuilder/PlumbingBrands";
import ImagesLogos from "@/components/admin/pagebuilder/ImagesLogos";
import CompanyImages from "@/components/admin/pagebuilder/CompanyImages";
import SiteTemplates from "@/components/admin/pagebuilder/SiteTemplates";
import MassPagesBuilder from "@/components/admin/pagebuilder/MassPagesBuilder";
import MassCampaignsList from "@/components/admin/pagebuilder/MassCampaignsList";
import MassCampaignTemplates from "@/components/admin/pagebuilder/MassCampaignTemplates";
import MassPagesHistory from "@/components/admin/pagebuilder/MassPagesHistory";

import LocalBusiness from "@/components/admin/pagebuilder/LocalBusiness";
import CampaignDashboard from "@/components/admin/pagebuilder/CampaignDashboard";
import CampaignForm from "@/components/admin/pagebuilder/CampaignForm";
import GeneratedPagesList from "@/components/admin/pagebuilder/GeneratedPagesList";
import PagePreview from "@/components/admin/pagebuilder/PagePreview";
import PageTemplates from "@/components/admin/pagebuilder/PageTemplates";
import TemplateForm from "@/components/admin/pagebuilder/TemplateForm";
import TemplateCampaignLink from "@/components/admin/pagebuilder/TemplateCampaignLink";
import AppointmentsAdd from "@/components/admin/appointments/AppointmentsAdd";
import AppointmentsList from "@/components/admin/appointments/AppointmentsList";
import AppointmentsCalendar from "@/components/admin/appointments/AppointmentsCalendar";
import SMSLinkSend from "@/components/admin/smslink/SMSLinkSend";
import SMSLinkList from "@/components/admin/smslink/SMSLinkList";
import HireLinkSend from "@/components/admin/hire/HireLinkSend";
import HireApplicationsList from "@/components/admin/hire/HireApplicationsList";
import AdminApplicantDetail from "@/components/admin/hire/AdminApplicantDetail";
import LogsList from "@/components/admin/LogsList";
import CallLogAdd from "@/components/admin/CallLogAdd";
import CallLogsList from "@/components/admin/CallLogsList";
import CallScreenPop from "@/components/admin/CallScreenPop";
import SMSScreenPop from "@/components/admin/SMSScreenPop";
import CustomersAdd from "@/components/admin/CustomersAdd";
import DiagnosticFeesList from "@/components/admin/DiagnosticFeesList";
import DiagnosticFeesAdd from "@/components/admin/DiagnosticFeesAdd";
import CustomersList from "@/components/admin/CustomersList";
import CustomerHistory from "@/components/admin/CustomerHistory";
import SiteProfileForm from "@/components/admin/siteprofile/SiteProfileForm";
import SiteProfilesList from "@/components/admin/siteprofile/SiteProfilesList";
import SiteProfilesLogs from "@/components/admin/siteprofile/SiteProfilesLogs";
import CalendarAdd from "@/components/admin/calendar/CalendarAdd";
import CalendarList from "@/components/admin/calendar/CalendarList";
import CompanyWebsiteMockup from "@/components/admin/CompanyWebsiteMockup";
import TopHeaderPreview from "@/components/admin/pagebuilder/TopHeaderPreview";
import GeneralSettings from "@/components/admin/pagebuilder/GeneralSettings";
import HeroSettings from "@/components/admin/pagebuilder/HeroSettings";
import TrustBarSettings from "@/components/admin/pagebuilder/TrustBarSettings";
import CoreServicesSettings from "@/components/admin/pagebuilder/CoreServicesSettings";
import ServiceDirectorySettings from "@/components/admin/pagebuilder/ServiceDirectorySettings";
import ServiceGuidesSettings from "@/components/admin/pagebuilder/ServiceGuidesSettings";
import FlagshipSettings from "@/components/admin/pagebuilder/FlagshipSettings";
import FaqSettings from "@/components/admin/pagebuilder/FaqSettings";
import FooterSettings from "@/components/admin/pagebuilder/FooterSettings";
import AboutUsSettings from "@/components/admin/pagebuilder/AboutUsSettings";
import FinancingSettings from "@/components/admin/pagebuilder/FinancingSettings";
import AirQualitySettings from "@/components/admin/pagebuilder/AirQualitySettings";
import ServicesPageSettings from "@/components/admin/pagebuilder/ServicesPageSettings";
import ProductsPageSettings from "@/components/admin/pagebuilder/ProductsPageSettings";
import BannerPreview from "@/components/admin/pagebuilder/BannerPreview";
import CouponList from "@/components/admin/pagebuilder/CouponList";
import PartnerListingsList from "@/components/admin/pagebuilder/PartnerListingsList";
import PartnerListingsAdd from "@/components/admin/pagebuilder/PartnerListingsAdd";
import MarqueeList from "@/components/admin/pagebuilder/MarqueeList";
import MarqueeAdd from "@/components/admin/pagebuilder/MarqueeAdd";
import PopupsList from "@/components/admin/pagebuilder/PopupsList";
import PopupsAdd from "@/components/admin/pagebuilder/PopupsAdd";
import AdminDashboard from "@/components/admin/AdminDashboard";
import UsersAdmin from "@/components/admin/users/UsersAdmin";
import FileManager from "@/components/admin/filemanager/FileManager";
// Consolidated tabbed components
import CompanyDashboard from "@/components/admin/pagebuilder/CompanyDashboard";
import HvacTabbed from "@/components/admin/pagebuilder/HvacTabbed";
import PlumbingTabbed from "@/components/admin/pagebuilder/PlumbingTabbed";
import HeaderMenusTabbed from "@/components/admin/pagebuilder/HeaderMenusTabbed";
import CTAIconsTabbed from "@/components/admin/pagebuilder/CTAIconsTabbed";
import DomainSettings from "@/components/admin/pagebuilder/DomainSettings";
import EmailListsList from "@/components/admin/emaillist/EmailListsList";
import EmailListForm from "@/components/admin/emaillist/EmailListForm";
import EmailTemplatesList from "@/components/admin/emaillist/EmailTemplatesList";
import ProductsAdmin from "@/components/admin/ProductsAdmin";
import ContentAdd from "@/components/admin/ContentAdd";
import ContentList from "@/components/admin/ContentList";
import ContentPreview from "@/components/admin/ContentPreview";
import GalleryAdd from "@/components/admin/GalleryAdd";
import GalleryList from "@/components/admin/GalleryList";
import ScreenPopsCalls from "@/components/admin/screenpops/ScreenPopsCalls";
import ScreenPopsSMS from "@/components/admin/screenpops/ScreenPopsSMS";
import InstallationsAdd from "@/components/admin/installations/InstallationsAdd";
import InstallationsList from "@/components/admin/installations/InstallationsList";
import InstallationAgreementForm from "@/components/admin/installations/InstallationAgreementForm";
import ServiceEstimateForm from "@/components/admin/service/ServiceEstimateForm";
import EstimateApprovalForm from "@/components/admin/service/EstimateApprovalForm";
import ServiceEstimatesList from "@/components/admin/service/ServiceEstimatesList";
import PartsListsEditor from "@/components/admin/service/PartsListsEditor";
import FieldServiceReportForm from "@/components/admin/service/FieldServiceReportForm";
import FieldServiceReportsList from "@/components/admin/service/FieldServiceReportsList";
import InstallationReceiptForm from "@/components/admin/installations/InstallationReceiptForm";
import InstallationReceiptsList from "@/components/admin/installations/InstallationReceiptsList";
import InstallationAgreementsList from "@/components/admin/installations/InstallationAgreementsList";
import InventoryAdd from "@/components/admin/inventory/InventoryAdd";
import InventoryList from "@/components/admin/inventory/InventoryList";
import TicketsAdd from "@/components/admin/workitems/TicketsAdd";
import TasksAdd from "@/components/admin/workitems/TasksAdd";
import WorkItemsList from "@/components/admin/workitems/WorkItemsList";
import WorkItemsLogs from "@/components/admin/workitems/WorkItemsLogs";
import WorkItemsBoard from "@/components/admin/workitems/WorkItemsBoard";



const Admin = () => {
  const { user, hasAdminAccess, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && (!user || !hasAdminAccess)) {
      navigate("/auth");
    }
  }, [user, hasAdminAccess, loading, navigate]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  // Render loading state or unauthorized state inside consistent wrapper
  const renderContent = () => {
    if (loading) {
      return (
        <div className="min-h-screen flex items-center justify-center w-full">
          <p>Loading...</p>
        </div>
      );
    }

    if (!user || !hasAdminAccess) {
      return null;
    }

    return (
      <div className="flex min-h-screen w-full">
        <CallScreenPop />
        <SMSScreenPop />
        {/* Mobile sidebar via Sheet */}
        {isMobile ? (
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="p-0 w-[280px]">
              <AdminSidebar onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
        ) : (
          /* Desktop: fixed/sticky sidebar */
          <aside className="hidden md:flex w-64 shrink-0 sticky top-0 h-screen border-r border-sidebar-border bg-sidebar overflow-y-auto">
            <AdminSidebar />
          </aside>
        )}

        {/* Main content area */}
        <div className="flex-1 flex flex-col min-w-0 bg-secondary/30">
          <header className="bg-background border-b sticky top-0 z-10">
            <div className="px-4 py-3 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <button onClick={() => setMobileOpen(true)} className="md:hidden p-1 rounded-md hover:bg-accent">
                  <Menu className="h-5 w-5" />
                </button>
                <h1 className="text-xl md:text-2xl font-bold truncate">Admin Panel</h1>
              </div>
              <div className="flex items-center gap-4">
                <span className="hidden md:block text-sm text-muted-foreground truncate max-w-[200px]">{user.email}</span>
                <NotificationBell />
                <Button onClick={handleSignOut} variant="outline" size="sm">
                  Sign Out
                </Button>
              </div>
            </div>
          </header>
          <SubmissionActionAlerts />
          <OverdueAppointmentAlerts />

          <main className="flex-1 p-1 md:p-2 overflow-auto admin-compact">
            <div className="mx-auto w-full max-w-[1280px]">
            <Routes>
              <Route path="/" element={<AdminDashboard />} />
              <Route path="/hero/add" element={<HeroAdd />} />
              <Route path="/hero/list" element={<HeroList />} />
              <Route path="/images/add" element={<HeroImagesAdd />} />
              <Route path="/images/list" element={<HeroImagesList />} />
              <Route path="/services/add" element={<ServicesAdd />} />
              <Route path="/services/list" element={<ServicesList />} />
              <Route path="/services/parts-lists" element={<PartsListsEditor />} />
              <Route path="/services/terms" element={<ServiceTermsList />} />
              <Route path="/services/terms/add" element={<ServiceTermsAdd />} />
              <Route path="/companies/add" element={<CompaniesAdd />} />
              <Route path="/companies/active" element={<ActiveCompaniesList />} />
              <Route path="/companies/deactive" element={<DeactiveCompaniesList />} />
              <Route path="/companies/view/:id" element={<CompanyView />} />
              <Route path="/vendors/add" element={<VendorsAdd />} />
              <Route path="/vendors/list" element={<VendorsList />} />
              <Route path="/employees/*" element={<EmployeesAdmin />} />
              <Route path="/customers/add" element={<CustomersAdd />} />
              <Route path="/customers/list" element={<CustomersList />} />
              <Route path="/customers/history" element={<CustomerHistory />} />
              <Route path="/appointments/add" element={<AppointmentsAdd />} />
              <Route path="/appointments/list" element={<AppointmentsList />} />
              <Route path="/site-profiles/list" element={<SiteProfilesList />} />
              <Route path="/site-profiles/logs" element={<SiteProfilesLogs />} />
              <Route path="/site-profiles/new" element={<SiteProfileForm />} />
              <Route path="/site-profiles/edit" element={<SiteProfileForm />} />
              <Route path="/appointments/open" element={<AppointmentsList />} />
              <Route path="/appointments/closed" element={<AppointmentsList />} />
              <Route path="/appointments/calendar" element={<AppointmentsCalendar />} />
              <Route path="/diagnostic-fees" element={<DiagnosticFeesList />} />
              <Route path="/diagnostic-fees/add" element={<DiagnosticFeesAdd />} />
              <Route path="/sms-link/send" element={<SMSLinkSend />} />
              <Route path="/sms-link/list" element={<SMSLinkList />} />
              <Route path="/new-hire/send" element={<HireLinkSend />} />
              <Route path="/new-hire/list" element={<HireApplicationsList />} />
              <Route path="/new-hire/applicant/:id" element={<AdminApplicantDetail />} />
              <Route path="/cities/import" element={<CitiesImport />} />
              <Route path="/business/import" element={<BusinessImport />} />
              {/* Global page builder routes */}
              <Route path="/page-builder/hvac-keywords" element={<HvacKeywords />} />
              <Route path="/page-builder/negative-keywords" element={<NegativeKeywords />} />
              <Route path="/page-builder/hvac-parts" element={<HvacParts />} />
              <Route path="/page-builder/equipment-brands" element={<EquipmentBrands />} />
              <Route path="/page-builder/plumbing-brands" element={<PlumbingBrands />} />
              <Route path="/page-builder/images-logos" element={<ImagesLogos />} />
              <Route path="/page-builder/site-templates" element={<SiteTemplates />} />
              <Route path="/page-builder/local-business" element={<LocalBusiness />} />
              <Route path="/page-builder/campaigns" element={<CampaignDashboard />} />
              <Route path="/page-builder/campaigns/:campaignId" element={<CampaignForm />} />
              <Route path="/page-builder/campaigns/:campaignId/pages" element={<GeneratedPagesList />} />
              <Route path="/page-builder/pages/:pageId/preview" element={<PagePreview />} />
              <Route path="/page-builder/templates" element={<PageTemplates />} />
              <Route path="/page-builder/templates/:templateId" element={<TemplateForm />} />
              <Route path="/page-builder/templates/:templateId/link" element={<TemplateCampaignLink />} />
              {/* Company-specific page builder routes */}
              <Route path="/page-builder/company/:companyId" element={<CompanyDashboard />} />
              <Route path="/page-builder/company/:companyId/profile" element={<CompanyWebsiteMockup />} />
              <Route path="/page-builder/company/:companyId/general" element={<GeneralSettings />} />
              <Route path="/page-builder/company/:companyId/top-header" element={<TopHeaderPreview />} />
              <Route path="/page-builder/company/:companyId/hero" element={<HeroSettings />} />
              <Route path="/page-builder/company/:companyId/trust-bar" element={<TrustBarSettings />} />
              <Route path="/page-builder/company/:companyId/core-services" element={<CoreServicesSettings />} />
              <Route path="/page-builder/company/:companyId/service-directory" element={<ServiceDirectorySettings />} />
              <Route path="/page-builder/company/:companyId/service-guides" element={<ServiceGuidesSettings />} />
              <Route path="/page-builder/company/:companyId/flagship" element={<FlagshipSettings />} />
              <Route path="/page-builder/company/:companyId/faq" element={<FaqSettings />} />
              <Route path="/page-builder/company/:companyId/about-us" element={<AboutUsSettings />} />
              <Route path="/page-builder/company/:companyId/about-us/:section" element={<AboutUsSettings />} />
              <Route path="/page-builder/company/:companyId/financing" element={<FinancingSettings />} />
              <Route path="/page-builder/company/:companyId/financing/:section" element={<FinancingSettings />} />
              <Route path="/page-builder/company/:companyId/air-quality" element={<AirQualitySettings />} />
              <Route path="/page-builder/company/:companyId/air-quality/:section" element={<AirQualitySettings />} />
              <Route path="/page-builder/company/:companyId/services-page" element={<ServicesPageSettings />} />
              <Route path="/page-builder/company/:companyId/services-page/:section" element={<ServicesPageSettings />} />
              <Route path="/page-builder/company/:companyId/products-page" element={<ProductsPageSettings />} />
              <Route path="/page-builder/company/:companyId/footer" element={<FooterSettings />} />
              <Route path="/page-builder/company/:companyId/banner" element={<BannerPreview />} />
              {/* Consolidated tabbed routes */}
              <Route path="/page-builder/company/:companyId/header-menus" element={<HeaderMenusTabbed />} />
              <Route path="/page-builder/company/:companyId/hvac" element={<HvacTabbed />} />
              <Route path="/page-builder/company/:companyId/plumbing" element={<PlumbingTabbed />} />
              <Route path="/page-builder/company/:companyId/cta-icons" element={<CTAIconsTabbed />} />
              {/* Other company routes */}
              <Route path="/page-builder/company/:companyId/campaigns" element={<CampaignDashboard />} />
              <Route path="/page-builder/company/:companyId/campaigns/:campaignId" element={<CampaignForm />} />
              <Route path="/page-builder/company/:companyId/campaigns/:campaignId/pages" element={<GeneratedPagesList />} />
              <Route path="/page-builder/company/:companyId/templates" element={<PageTemplates />} />
              <Route path="/page-builder/company/:companyId/templates/:templateId" element={<TemplateForm />} />
              <Route path="/page-builder/company/:companyId/hvac-keywords" element={<HvacKeywords />} />
              <Route path="/page-builder/company/:companyId/positive-keywords" element={<HvacKeywords />} />
              <Route path="/page-builder/company/:companyId/negative-keywords" element={<NegativeKeywords />} />
              <Route path="/page-builder/company/:companyId/negative-search-terms" element={<NegativeKeywords />} />
              <Route path="/page-builder/company/:companyId/positive-search-terms" element={<HvacKeywords />} />
              <Route path="/page-builder/company/:companyId/hvac-parts" element={<HvacParts />} />
              <Route path="/page-builder/company/:companyId/equipment-brands" element={<EquipmentBrands />} />
              <Route path="/page-builder/company/:companyId/plumbing-brands" element={<PlumbingBrands />} />
              <Route path="/page-builder/company/:companyId/images-logos" element={<CompanyImages />} />
              <Route path="/page-builder/company/:companyId/site-templates" element={<SiteTemplates />} />
              <Route path="/page-builder/company/:companyId/mass-pages" element={<MassPagesBuilder />} />
              <Route path="/page-builder/company/:companyId/mass-pages/master" element={<MassCampaignsList kind="master" />} />
              <Route path="/page-builder/company/:companyId/mass-pages/templates" element={<MassCampaignTemplates />} />
              <Route path="/page-builder/company/:companyId/mass-pages/history" element={<MassPagesHistory />} />



              <Route path="/page-builder/company/:companyId/local-business" element={<LocalBusiness />} />
              <Route path="/page-builder/company/:companyId/accordion-list/coupon" element={<CouponList />} />
              <Route path="/page-builder/company/:companyId/partner-listings" element={<PartnerListingsList />} />
              <Route path="/page-builder/company/:companyId/partner-listings/add" element={<PartnerListingsAdd />} />
              <Route path="/page-builder/company/:companyId/partner-listings/edit" element={<PartnerListingsAdd />} />
              <Route path="/page-builder/company/:companyId/marquee" element={<MarqueeList />} />
              <Route path="/page-builder/company/:companyId/marquee/add" element={<MarqueeAdd />} />
              <Route path="/page-builder/company/:companyId/marquee/edit" element={<MarqueeAdd />} />
              <Route path="/page-builder/company/:companyId/popups" element={<PopupsList />} />
              <Route path="/page-builder/company/:companyId/popups/add" element={<PopupsAdd />} />
              <Route path="/page-builder/company/:companyId/popups/edit" element={<PopupsAdd />} />
              <Route path="/page-builder/company/:companyId/domain-settings" element={<DomainSettings />} />
              <Route path="/logs/call" element={<CallLogAdd />} />
              <Route path="/logs/call-log" element={<CallLogsList />} />
              <Route path="/logs/list" element={<LogsList />} />
              <Route path="/calendar/add" element={<CalendarAdd />} />
              <Route path="/calendar/list" element={<CalendarList />} />
              <Route path="/users" element={<UsersAdmin />} />
              <Route path="/email-lists" element={<EmailListsList />} />
              <Route path="/email-lists/add" element={<EmailListForm />} />
              <Route path="/email-lists/edit" element={<EmailListForm />} />
              <Route path="/email-templates" element={<EmailTemplatesList />} />
              <Route path="/products/*" element={<ProductsAdmin />} />
              <Route path="/contents/add" element={<ContentAdd />} />
              <Route path="/contents/list" element={<ContentList />} />
              <Route path="/contents/preview" element={<ContentPreview />} />
              <Route path="/galleries/add" element={<GalleryAdd />} />
              <Route path="/galleries/list" element={<GalleryList />} />
              <Route path="/screen-pops/calls" element={<ScreenPopsCalls />} />
              <Route path="/screen-pops/sms" element={<ScreenPopsSMS />} />
              <Route path="/file-manager" element={<FileManager />} />
              <Route path="/installations/add" element={<InstallationsAdd />} />
              <Route path="/installations/list" element={<InstallationsList />} />
              <Route path="/installations/agreements/new" element={<InstallationAgreementForm />} />
              <Route path="/installations/agreements" element={<InstallationAgreementsList />} />
              <Route path="/installations/receipts/new" element={<InstallationReceiptForm />} />
              <Route path="/installations/receipts" element={<InstallationReceiptsList />} />
              <Route path="/service-estimates/new" element={<ServiceEstimateForm />} />
              <Route path="/service-estimates" element={<ServiceEstimatesList />} />
              <Route path="/estimate-approvals" element={<EstimateApprovalForm />} />
              <Route path="/decline-reports/new" element={<FieldServiceReportForm key="decline" kind="decline" />} />
              <Route path="/decline-reports" element={<FieldServiceReportsList key="decline" kind="decline" />} />
              <Route path="/warranty-documents/new" element={<FieldServiceReportForm key="warranty" kind="warranty" />} />
              <Route path="/warranty-documents" element={<FieldServiceReportsList key="warranty" kind="warranty" />} />
              <Route path="/right-to-repair/new" element={<FieldServiceReportForm key="right-to-repair" rightToRepair />} />
              <Route path="/right-to-repair" element={<FieldServiceReportsList key="right-to-repair" rightToRepair />} />
              <Route path="/buyer-seller-reports/new" element={<FieldServiceReportForm key="buyer-seller" buyerSeller />} />
              <Route path="/buyer-seller-reports" element={<FieldServiceReportsList key="buyer-seller" buyerSeller />} />
              <Route path="/field-reports/new" element={<FieldServiceReportForm />} />
              <Route path="/field-reports" element={<FieldServiceReportsList />} />
              <Route path="/service-receipts/new" element={<InstallationReceiptForm service />} />
              <Route path="/service-receipts" element={<InstallationReceiptsList service />} />
              <Route path="/inventory/add" element={<InventoryAdd />} />
              <Route path="/inventory/receiving" element={<InventoryList mode="receiving" />} />
              <Route path="/inventory/history" element={<InventoryList mode="history" />} />
              <Route path="/tickets/add" element={<TicketsAdd />} />
              <Route path="/tickets/list" element={<WorkItemsList kind="ticket" />} />
              <Route path="/tasks/add" element={<TasksAdd />} />
              <Route path="/tasks/list" element={<WorkItemsList kind="task" />} />
              <Route path="/work-items/board" element={<WorkItemsBoard />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/logs/tickets" element={<WorkItemsLogs kind="ticket" />} />
              <Route path="/logs/tasks" element={<WorkItemsLogs kind="task" />} />
            </Routes>

            </div>
          </main>
        </div>
      </div>
    );
  };

  return renderContent();
};

export default Admin;
