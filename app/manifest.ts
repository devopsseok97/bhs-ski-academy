import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "배호성 스키 아카데미",
    short_name: "배호성스키",
    description: "배호성 스키 아카데미 반편성 안내",
    start_url: "/admin",
    display: "standalone",
    background_color: "#eaf5fb",
    theme_color: "#102a43",
    lang: "ko",
    icons: [
      { src: "/icon.png", sizes: "any", type: "image/png" },
      { src: "/apple-icon.png", sizes: "any", type: "image/png", purpose: "any" },
    ],
  };
}
