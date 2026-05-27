import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
  X,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      richColors
      closeButton
      position="bottom-right"
      toastOptions={{
        classNames: {
          // Main toast container
          toast:
            "tw:rounded-xl tw:border tw:shadow-lg tw:backdrop-blur-md tw:transition-all tw:duration-300 " +
            "tw:bg-white/90 tw:text-gray-900 tw:border-gray-200 tw:dark:bg-gray-900/90 tw:dark:text-gray-100 tw:dark:border-gray-800 " +
            "tw:flex tw:items-center tw:justify-start tw:gap-4 tw:min-h-16 tw:px-4 tw:py-3 tw:pr-12 tw:relative", // justify-between to push content left and close right; pr-12 for close space

          // Title & description - left aligned
          title: "tw:font-medium tw:text-sm tw:text-left tw:leading-tight",
          description: "tw:text-xs tw:opacity-80 tw:text-left tw:mt-1",

          // Close button: plain X icon, no badge/background, positioned top-right but vertically centered
          closeButton:
            " tw:absolute tw:top-2/5 tw:-right-2 tw:ml-auto tw:border-none tw:bg-transparent tw:p-0 tw:rounded-none " +
            " tw:h-6 tw:w-10 tw:text-gray-900 tw:dark:text-gray-100 tw:transition-opacity",
           
          // Optional: action/cancel buttons
          actionButton: "tw:bg-blue-500 tw:text-white tw:hover:bg-blue-600",
          cancelButton:
            "tw:bg-gray-200 tw:text-gray-900 tw:dark:bg-gray-800 tw:dark:text-gray-100",
        },
      }}
      icons={{
        success: (
          <CircleCheckIcon className="tw:size-5 tw:text-green-600 tw:dark:text-green-500" />
        ),
        info: (
          <InfoIcon className="tw:size-5 tw:text-blue-600 tw:dark:text-blue-400" />
        ),
        warning: (
          <TriangleAlertIcon className="tw:size-5 tw:text-yellow-600 tw:dark:text-yellow-400" />
        ),
        error: (
          <OctagonXIcon className="tw:size-5 tw:text-red-600 tw:dark:text-red-500" />
        ),
        loading: (
          <Loader2Icon className="tw:size-5 tw:animate-spin tw:text-blue-500 tw:dark:text-blue-400" />
        ),
        close: (
          <X className="tw:size-5 tw:text-gray-500 tw:dark:text-gray-500 tw:hover:text-gray-900 tw:dark:hover:text-gray-100 tw:transition-colors" />
        ),
      }}
      {...props}
    />
  );
};

export { Toaster };
