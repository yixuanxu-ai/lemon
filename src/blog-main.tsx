import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./lib/reveal"
import BlogPage from "./pages/blog"

createRoot(document.getElementById("root")!).render(<StrictMode><BlogPage /></StrictMode>)
