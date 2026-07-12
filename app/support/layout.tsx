import { Metadata } from "next";

export const metadata: Metadata = {
  title: "고객센터 | 공장통",
  description: "공장통 고객센터입니다. 자주 묻는 질문, 1:1 문의 등 다양한 궁금증을 해결해 드립니다.",
};

export default function SupportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
