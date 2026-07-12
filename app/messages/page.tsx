"use client"

import { useState } from "react"
import Link from "next/link"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Search,
  Send,
  Phone,
  Video,
  MoreVertical,
  Paperclip,
  Image as ImageIcon,
  Smile,
  Check,
  CheckCheck,
  Clock,
  MapPin,
  Building2,
  MessageCircle,
  Bell,
  Star,
  Archive,
  Trash2,
  Pin,
  Filter,
  ChevronDown,
  Mic,
  HandCoins,
  TrendingDown,
  Gavel,
} from "lucide-react"

// Mock conversation data
const conversations = [
  {
    id: 1,
    name: "김철수 공인중개사",
    avatar: "/placeholder.svg",
    lastMessage: "네, 그 가격이면 협상 가능합니다. 언제 방문하시겠습니까?",
    time: "방금",
    unread: 2,
    online: true,
    isPinned: true,
    property: "시흥 정왕동 제조공장 500평",
    type: "negotiation",
  },
  {
    id: 2,
    name: "박영희 대표",
    avatar: "/placeholder.svg",
    lastMessage: "사진 추가로 보내드렸습니다. 확인 부탁드립니다.",
    time: "10분 전",
    unread: 0,
    online: true,
    isPinned: true,
    property: "안산 반월공단 창고",
    type: "inquiry",
  },
  {
    id: 3,
    name: "이민호 부장",
    avatar: "/placeholder.svg",
    lastMessage: "흥정가 38억으로 제안드립니다.",
    time: "1시간 전",
    unread: 1,
    online: false,
    isPinned: false,
    property: "평택 포승 물류창고",
    type: "offer",
  },
  {
    id: 4,
    name: "정수진 실장",
    avatar: "/placeholder.svg",
    lastMessage: "계약 조건 검토 후 연락드리겠습니다.",
    time: "3시간 전",
    unread: 0,
    online: false,
    isPinned: false,
    property: "화성 향남 공장부지",
    type: "contract",
  },
  {
    id: 5,
    name: "최준혁 대표",
    avatar: "/placeholder.svg",
    lastMessage: "임대 조건 조정이 가능할까요?",
    time: "어제",
    unread: 0,
    online: true,
    isPinned: false,
    property: "김포 고촌 스마트공장",
    type: "negotiation",
  },
]

// Mock messages for selected conversation
const mockMessages = [
  {
    id: 1,
    sender: "other",
    name: "김철수 공인중개사",
    message: "안녕하세요! 시흥 정왕동 제조공장 매물에 관심 가져주셔서 감사합니다.",
    time: "오전 10:30",
    status: "read",
  },
  {
    id: 2,
    sender: "me",
    message: "네, 안녕하세요. 매물 상세 정보 좀 더 알 수 있을까요?",
    time: "오전 10:32",
    status: "read",
  },
  {
    id: 3,
    sender: "other",
    name: "김철수 공인중개사",
    message: "물론이죠. 현재 매물은 대지 500평, 건물 300평 규모이며 전기 용량 500kW가 확보되어 있습니다.",
    time: "오전 10:35",
    status: "read",
  },
  {
    id: 4,
    sender: "other",
    name: "김철수 공인중개사",
    message: "현재 매매가는 45억이며, 시세 대비 적정한 가격입니다.",
    time: "오전 10:36",
    status: "read",
  },
  {
    id: 5,
    sender: "me",
    message: "좋습니다. 혹시 가격 협상이 가능할까요? 42억 정도로 생각하고 있습니다.",
    time: "오전 11:00",
    status: "read",
  },
  {
    id: 6,
    sender: "system",
    type: "offer",
    message: "가격 제안",
    offerAmount: "42억원",
    originalPrice: "45억원",
    discount: "6.7%",
    time: "오전 11:00",
  },
  {
    id: 7,
    sender: "other",
    name: "김철수 공인중개사",
    message: "제안 감사합니다. 매도인에게 전달 후 답변드리겠습니다.",
    time: "오전 11:15",
    status: "read",
  },
  {
    id: 8,
    sender: "system",
    type: "counter_offer",
    message: "역제안",
    offerAmount: "43억 5천만원",
    originalPrice: "45억원",
    discount: "3.3%",
    time: "오후 2:30",
  },
  {
    id: 9,
    sender: "other",
    name: "김철수 공인중개사",
    message: "매도인이 43억 5천에는 협상 가능하다고 합니다. 어떻게 생각하시나요?",
    time: "오후 2:32",
    status: "read",
  },
  {
    id: 10,
    sender: "me",
    message: "네, 그 가격이면 긍정적으로 검토하겠습니다. 현장 방문 가능할까요?",
    time: "오후 3:00",
    status: "read",
  },
  {
    id: 11,
    sender: "other",
    name: "김철수 공인중개사",
    message: "네, 그 가격이면 협상 가능합니다. 언제 방문하시겠습니까?",
    time: "오후 3:05",
    status: "delivered",
  },
]

export default function MessagesPage() {
  const [selectedConversation, setSelectedConversation] = useState(conversations[0])
  const [message, setMessage] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [showOfferModal, setShowOfferModal] = useState(false)
  const [offerAmount, setOfferAmount] = useState("")

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "negotiation":
        return <HandCoins className="h-3 w-3" />
      case "offer":
        return <TrendingDown className="h-3 w-3" />
      case "inquiry":
        return <MessageCircle className="h-3 w-3" />
      case "contract":
        return <Gavel className="h-3 w-3" />
      default:
        return <MessageCircle className="h-3 w-3" />
    }
  }

  const getTypeBadge = (type: string) => {
    const configs: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      negotiation: { label: "흥정중", variant: "default" },
      offer: { label: "제안", variant: "secondary" },
      inquiry: { label: "문의", variant: "outline" },
      contract: { label: "계약", variant: "destructive" },
    }
    const config = configs[type] || configs.inquiry
    return (
      <Badge variant={config.variant} className="text-xs gap-1">
        {getTypeIcon(type)}
        {config.label}
      </Badge>
    )
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-6">
        <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden h-[calc(100vh-200px)] min-h-[600px]">
          <div className="flex h-full">
            {/* Conversation List */}
            <div className="w-96 border-r border-border flex flex-col">
              {/* List Header */}
              <div className="p-4 border-b border-border">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-foreground">메시지</h2>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Filter className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Bell className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="대화 검색..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* Tabs */}
              <Tabs defaultValue="all" className="flex-1 flex flex-col">
                <TabsList className="grid grid-cols-4 mx-4 mt-2">
                  <TabsTrigger value="all" className="text-xs">전체</TabsTrigger>
                  <TabsTrigger value="negotiation" className="text-xs">흥정</TabsTrigger>
                  <TabsTrigger value="inquiry" className="text-xs">문의</TabsTrigger>
                  <TabsTrigger value="contract" className="text-xs">계약</TabsTrigger>
                </TabsList>

                <TabsContent value="all" className="flex-1 overflow-y-auto m-0">
                  <div className="divide-y divide-border">
                    {conversations.map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => setSelectedConversation(conv)}
                        className={`w-full p-4 text-left hover:bg-muted/50 transition-colors ${
                          selectedConversation.id === conv.id ? "bg-muted" : ""
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className="relative">
                            <Avatar className="h-12 w-12">
                              <AvatarImage src={conv.avatar} />
                              <AvatarFallback className="bg-primary/10 text-primary">
                                {conv.name[0]}
                              </AvatarFallback>
                            </Avatar>
                            {conv.online && (
                              <span className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 border-2 border-card rounded-full" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-2">
                                {conv.isPinned && <Pin className="h-3 w-3 text-primary" />}
                                <span className="font-medium text-foreground truncate">{conv.name}</span>
                              </div>
                              <span className="text-xs text-muted-foreground">{conv.time}</span>
                            </div>
                            <div className="flex items-center gap-2 mb-1">
                              <Building2 className="h-3 w-3 text-muted-foreground shrink-0" />
                              <span className="text-xs text-muted-foreground truncate">{conv.property}</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <p className="text-sm text-muted-foreground truncate pr-2">{conv.lastMessage}</p>
                              <div className="flex items-center gap-2 shrink-0">
                                {getTypeBadge(conv.type)}
                                {conv.unread > 0 && (
                                  <span className="h-5 min-w-5 px-1.5 bg-primary text-primary-foreground text-xs font-medium rounded-full flex items-center justify-center">
                                    {conv.unread}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            {/* Chat Area */}
            <div className="flex-1 flex flex-col">
              {/* Chat Header */}
              <div className="p-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={selectedConversation.avatar} />
                    <AvatarFallback className="bg-primary/10 text-primary">
                      {selectedConversation.name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground">{selectedConversation.name}</h3>
                      {selectedConversation.online && (
                        <span className="text-xs text-green-500">온라인</span>
                      )}
                    </div>
                    <Link 
                      href="/listings/1" 
                      className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                    >
                      <Building2 className="h-3 w-3" />
                      {selectedConversation.property}
                    </Link>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-2">
                    <Phone className="h-4 w-4" />
                    전화
                  </Button>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Video className="h-4 w-4" />
                    화상
                  </Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {mockMessages.map((msg) => {
                  if (msg.sender === "system" && (msg.type === "offer" || msg.type === "counter_offer")) {
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className={`${msg.type === "offer" ? "bg-primary/10 border-primary/20" : "bg-accent/10 border-accent/20"} border rounded-xl p-4 max-w-md w-full`}>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              {msg.type === "offer" ? (
                                <TrendingDown className="h-5 w-5 text-primary" />
                              ) : (
                                <HandCoins className="h-5 w-5 text-accent" />
                              )}
                              <span className="font-semibold text-foreground">
                                {msg.type === "offer" ? "가격 제안" : "역제안"}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">{msg.time}</span>
                          </div>
                          <div className="flex items-end justify-between">
                            <div>
                              <p className="text-2xl font-bold text-foreground">{msg.offerAmount}</p>
                              <p className="text-sm text-muted-foreground">
                                기존가 {msg.originalPrice} ({msg.discount} 할인)
                              </p>
                            </div>
                            {msg.type === "counter_offer" && (
                              <div className="flex gap-2">
                                <Button size="sm" variant="outline">거절</Button>
                                <Button size="sm">수락</Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${msg.sender === "me" ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`flex gap-2 max-w-[70%] ${msg.sender === "me" ? "flex-row-reverse" : ""}`}>
                        {msg.sender === "other" && (
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarImage src="/placeholder.svg" />
                            <AvatarFallback className="bg-primary/10 text-primary text-xs">
                              {msg.name?.[0]}
                            </AvatarFallback>
                          </Avatar>
                        )}
                        <div>
                          <div
                            className={`rounded-2xl px-4 py-2.5 ${
                              msg.sender === "me"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            <p className="text-sm">{msg.message}</p>
                          </div>
                          <div className={`flex items-center gap-1 mt-1 ${msg.sender === "me" ? "justify-end" : ""}`}>
                            <span className="text-xs text-muted-foreground">{msg.time}</span>
                            {msg.sender === "me" && (
                              msg.status === "read" ? (
                                <CheckCheck className="h-3 w-3 text-primary" />
                              ) : (
                                <Check className="h-3 w-3 text-muted-foreground" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Quick Actions */}
              <div className="px-4 py-2 border-t border-border bg-muted/30">
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 gap-1.5 text-xs"
                    onClick={() => setShowOfferModal(true)}
                  >
                    <HandCoins className="h-3.5 w-3.5" />
                    가격 제안
                  </Button>
                  <Button variant="outline" size="sm" className="shrink-0 gap-1.5 text-xs">
                    <Clock className="h-3.5 w-3.5" />
                    방문 예약
                  </Button>
                  <Button variant="outline" size="sm" className="shrink-0 gap-1.5 text-xs">
                    <MapPin className="h-3.5 w-3.5" />
                    위치 확인
                  </Button>
                  <Button variant="outline" size="sm" className="shrink-0 gap-1.5 text-xs">
                    <Star className="h-3.5 w-3.5" />
                    찜하기
                  </Button>
                </div>
              </div>

              {/* Message Input */}
              <div className="p-4 border-t border-border">
                <div className="flex items-end gap-2">
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
                      <Paperclip className="h-5 w-5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
                      <ImageIcon className="h-5 w-5" />
                    </Button>
                  </div>
                  <div className="flex-1 relative">
                    <Input
                      placeholder="메시지를 입력하세요..."
                      className="pr-10"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                    <Button variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7">
                      <Smile className="h-4 w-4" />
                    </Button>
                  </div>
                  <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0">
                    <Mic className="h-5 w-5" />
                  </Button>
                  <Button size="icon" className="h-9 w-9 shrink-0">
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Offer Modal */}
        {showOfferModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-card rounded-xl p-6 w-full max-w-md mx-4 shadow-xl">
              <h3 className="text-lg font-bold text-foreground mb-4">가격 제안하기</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {selectedConversation.property}에 대한 가격을 제안하세요.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">현재 매물가</label>
                  <p className="text-2xl font-bold text-foreground">45억원</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">제안 가격</label>
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="예: 42억"
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(e.target.value)}
                      className="text-lg"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">원</span>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">제안 메시지 (선택)</label>
                  <textarea
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none h-20"
                    placeholder="가격 제안에 대한 추가 메시지를 입력하세요..."
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <Button variant="outline" className="flex-1" onClick={() => setShowOfferModal(false)}>
                  취소
                </Button>
                <Button className="flex-1" onClick={() => setShowOfferModal(false)}>
                  제안 보내기
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  )
}
