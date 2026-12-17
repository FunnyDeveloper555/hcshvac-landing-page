import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Registration from "./pages/Registration";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import ServiceDetail from "./pages/ServiceDetail";
import BookingForm from "./pages/BookingForm";
import QuoteApproval from "./pages/QuoteApproval";
import InstallationAgreement from "./pages/InstallationAgreement";
import EstimateForm from "./pages/EstimateForm";
import ServiceEstimate from "./pages/ServiceEstimate";
import FieldReport from "./pages/FieldReport";
import InstallationReceipt from "./pages/InstallationReceipt";
import SourcingResponse from "./pages/SourcingResponse";
import ResetPassword from "./pages/ResetPassword";
import HireApplicationForm from "./pages/HireApplicationForm";
import CompanyLanding from "./pages/CompanyLanding";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import NotFound from "./pages/NotFound";
import FileServer from "./pages/FileServer";
import Unsubscribe from "./pages/Unsubscribe";
import ApplicantPortal from "./pages/ApplicantPortal";
import ApplicantSetPassword from "./pages/ApplicantSetPassword";

import { getSubdomainSlug } from "./hooks/useSubdomainSlug";
import { blueFlameWebsiteDestination } from "./lib/blueFlameWebsite";
import { bestComfortWebsiteDestination } from "./lib/bestComfortWebsite";

const queryClient = new QueryClient();

const subdomainSlug = getSubdomainSlug();
const blueFlameDestination = blueFlameWebsiteDestination(window.location.hostname, window.location.pathname) ?? bestComfortWebsiteDestination(window.location.pathname);
if (blueFlameDestination) {
  window.location.replace(blueFlameDestination + window.location.search + window.location.hash);
}

/**
 * template.hcshvac.com serves the original Amerce HTML demo, which lives as
 * static files in /public/amerce-template. Redirect before React routing so
 * the browser loads the real theme pages (index.html, shop, product, ...).
 */
if (
  (subdomainSlug === "template" && !window.location.pathname.startsWith("/amerce-template")) ||
  window.location.pathname === "/template" ||
  window.location.pathname === "/template/"
) {
  window.location.replace("/amerce-template/index.html");
}



/** Emailed, texted and printable document links. Listed once so they open on the main site and on every company site. */
const linkRoutes = (
  <>
    <Route path="/apply/:token" element={<HireApplicationForm />} />
    <Route path="/book/:token" element={<BookingForm />} />
    <Route path="/quote/:token" element={<QuoteApproval />} />
    <Route path="/agreement/:token" element={<InstallationAgreement />} />
    <Route path="/estimate-form/:id" element={<EstimateForm />} />
    <Route path="/service-estimate/:token" element={<ServiceEstimate />} />
    <Route path="/service-estimate-approval/:token" element={<ServiceEstimate approvalForm />} />
    <Route path="/decline-report/:id" element={<FieldReport kind="decline" />} />
    <Route path="/warranty-document/:id" element={<FieldReport kind="warranty" />} />
    <Route path="/right-to-repair/:id" element={<FieldReport rightToRepair />} />
    <Route path="/buyer-seller-report/:id" element={<FieldReport buyerSeller />} />
    <Route path="/field-report/:id" element={<FieldReport />} />
    <Route path="/installation-receipt/:id" element={<InstallationReceipt />} />
    <Route path="/field-service-receipt/:id" element={<InstallationReceipt service />} />
    <Route path="/ticket/SPA/:token" element={<SourcingResponse />} />
    <Route path="/reset-password" element={<ResetPassword />} />
  </>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        {subdomainSlug ? (
          /* Subdomain detected — render company landing as the entire site,
             but still expose public token-based flows so links work from
             any host (apex or subdomain). */
          <Routes>
            {linkRoutes}
            <Route path="/applicant" element={<ApplicantPortal />} />
            <Route path="/applicant/set-password" element={<ApplicantSetPassword />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/fileserver" element={<FileServer />} />
            <Route path="*" element={<CompanyLanding subdomainSlug={subdomainSlug} />} />

          </Routes>
        ) : (
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/registration" element={<Registration />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/admin/*" element={<Admin />} />
            {linkRoutes}
            <Route path="/services/:id" element={<ServiceDetail />} />
            <Route path="/company/:slug" element={<CompanyLanding />} />
            <Route path="/company/:slug/:massSlug" element={<CompanyLanding />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:id" element={<ProductDetail />} />
            <Route path="/fileserver" element={<FileServer />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/applicant" element={<ApplicantPortal />} />
            <Route path="/applicant/set-password" element={<ApplicantSetPassword />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}

            <Route path="*" element={<NotFound />} />
          </Routes>
        )}
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
