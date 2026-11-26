import HeroSection from "./HeroSection";
import LandingFooter from "./LandingFooter";
import LandingNavigation from "./LandingNavigation";
import ProductShowcaseSection from "./ProductShowcaseSection";

export default function LandingPageContent() {
  return (
    <div className="marketing-page">
      <LandingNavigation />

      <HeroSection />
      <ProductShowcaseSection />
      <LandingFooter />
    </div>
  );
}
