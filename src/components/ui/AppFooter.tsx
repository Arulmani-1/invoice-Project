import { Footer, FooterContent, FooterText } from "./footer";

export function AppFooter() {
  return (
    <Footer>
      <FooterContent className="tw:flex  tw:justify-end tw:dark:text-gray-200 tw:dark:bg-gray-700 ">
        <FooterText>
          <span className="tw:text-indigo-500 tw:text-xs">© </span>
          <span className="tw:text-gray-500 tw:text-xs tw:dark:text-gray-100">
            {" "}
            Designed & Developed by{" "}
          </span>
          <span className="tw:text-indigo-500 tw:text-xs">
            {" "}
            IAT Solutions 2025
          </span>
        </FooterText>
      </FooterContent>
    </Footer>
  );
}

export default AppFooter;
