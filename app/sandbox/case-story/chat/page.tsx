import type { Metadata } from "next";
import { PhoneChatPage } from "../phone-screens";
// For Circular XX and its fill-ins, declared with the story's styles.
import "../case-story.module.css";

export const metadata: Metadata = { title: "Phone chat · Healthier", robots: { index: false } };

/** The phone's whole chat, all three chapters, on one page: for adjusting its words and styling. Changes here are changes in the phone. */
export default function PhoneChat() {
  return <PhoneChatPage />;
}
