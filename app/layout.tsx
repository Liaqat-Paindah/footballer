import { Toaster } from "sonner";
import "./globals.css";
export const metadata = { title: "mgtwell | M&E Sampling" };
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}<Toaster position="bottom-right" closeButton visibleToasts={3} duration={3500} toastOptions={{className:"mgt-toast"}} /></body></html>
}
