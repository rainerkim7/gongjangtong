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
  Bell,
  Check,
  CheckCheck,
  MessageCircle,
  HandCoins,
  TrendingDown,
  Calendar,
  Eye,
  Heart,
  Star,
  Clock,
  Building2,
  MapPin,
  Settings,
  Trash2,
  MoreVertical,
  Filter,
  ChevronRight,
} from "lucide-react"

// Mock notifications
const notifications = [
  {
    id: 1,
    type: "offer",
    title: "새로운 가격 제안",
    message: "김철수 공인중개사가 시흥 정왕동 제조공장에 42억원을 제안했습니다.",
    time: "5분 전",
    read: false,
    property: "시흥 정왕동 제조공장 500평",
    propertyId: "1",
    actionUrl: "/messages",
  },
  {
    id: 2,
    type: "counter_offer",
    title: "역제안 도착",
    message: "박영희 대표가 안산 반월공단 창고에 대해 역제안 23억원을 보냈습니다.",
    time: "1시간 전",
    read: false,
    property: "안산 반월공단 창고",
    propertyId: "2",
    actionUrl: "/messages",
  },
  {
    id: 3,
    type: "message",
    title: "새 메시지",
    message: "이민호 부장님이 메시지를 보냈습니다: \"현장 방문 일정 조율 가능하신가요?\"",
    time: "2시간 전",
    read: false,
    property: "평택 포승 물류창고",
    propertyId: "3",
    actionUrl: "/messages",
  },
  {
    id: 4,
    type: "view",
    title: "매물 조회",
    message: "회원 15명이 오늘 회원님의 매물을 조회했습니다.",
    time: "3시간 전",
    read: true,
    actionUrl: "/dashboard",
  },
  {
    id: 5,
    type: "favorite",
    title: "찜 알림",
    message: "최준혁 대표가 김포 고촌 스마트공장을 찜했습니다.",
    time: "5시간 전",
    read: true,
    property: "김포 고촌 스마트공장",
    propertyId: "5",
    actionUrl: "/listings/5",
  },
  {
    id: 6,
    type: "schedule",
    title: "방문 예약 요청",
    message: "정수진 실장님이 화성 향남 공장부지 방문을 요청했습니다.",
    time: "어제",
    read: true,
    property: "화성 향남 공장부지",
    propertyId: "4",
    actionUrl: "/dashboard",
  },
  {
    id: 7,
    type: "system",
    title: "매물 등록 완료",
    message: "인천 남동공단 제조공장 매물이 성공적으로 등록되었습니다.",
    time: "어제",
    read: true,
    property: "인천 남동공단 제조공장",
    propertyId: "6",
    actionUrl: "/listings/6",
  },
  {
    id: 8,
    type: "price_change",
    title: "관심 매물 가격 변동",
    message: "찜한 매물 \"수원 권선 창고\"의 가격이 18억에서 16억으로 변경되었습니다.",
    time: "2일 전",
    read: true,
    property: "수원 권선 창고",
    propertyId: "7",
    actionUrl: "/listings/7",
  },
]

export default function NotificationsPage() {
  const [activeTab, setActiveTab] = useState("all")
  const [notificationList, setNotificationList] = useState(notifications)

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "offer":
        return <TrendingDown className="h-5 w-5 text-primary" />
      case "counter_offer":
        return <HandCoins className="h-5 w-5 text-accent" />
      case "message":
        return <MessageCircle className="h-5 w-5 text-blue-500" />
      case "view":
        return <Eye className="h-5 w-5 text-purple-500" />
      case "favorite":
        return <Heart className="h-5 w-5 text-red-500" />
      case "schedule":
        return <Calendar className="h-5 w-5 text-orange-500" />
      case "system":
        return <Check className="h-5 w-5 text-green-500" />
      case "price_change":
        return <TrendingDown className="h-5 w-5 text-emerald-500" />
      default:
        return <Bell className="h-5 w-5 text-muted-foreground" />
    }
  }

  const getTypeBadge = (type: string) => {
    const configs: Record<string, { label: string; className: string }> = {
      offer: { label: "제안", className: "bg-primary/10 text-primary" },
      counter_offer: { label: "역제안", className: "bg-accent/10 text-accent" },
      message: { label: "메시지", className: "bg-blue-500/10 text-blue-500" },
      view: { label: "조회", className: "bg-purple-500/10 text-purple-500" },
      favorite: { label: "찜", className: "bg-red-500/10 text-red-500" },
      schedule: { label: "예약", className: "bg-orange-500/10 text-orange-500" },
      system: { label: "시스템", className: "bg-green-500/10 text-green-500" },
      price_change: { label: "가격변동", className: "bg-emerald-500/10 text-emerald-500" },
    }
    const config = configs[type] || { label: "알림", className: "bg-muted text-muted-foreground" }
    return <Badge className={`${config.className} text-xs`}>{config.label}</Badge>
  }

  const markAsRead = (id: number) => {
    setNotificationList(
      notificationList.map((n) => (n.id === id ? { ...n, read: true } : n))
    )
  }

  const markAllAsRead = () => {
    setNotificationList(notificationList.map((n) => ({ ...n, read: true })))
  }

  const deleteNotification = (id: number) => {
    setNotificationList(notificationList.filter((n) => n.id !== id))
  }

  const unreadCount = notificationList.filter((n) => !n.read).length

  const filteredNotifications = notificationList.filter((n) => {
    if (activeTab === "all") return true
    if (activeTab === "offers") return n.type === "offer" || n.type === "counter_offer"
    if (activeTab === "messages") return n.type === "message"
    if (activeTab === "activity") return ["view", "favorite", "schedule"].includes(n.type)
    return true
  })

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-foreground">알림</h1>
              <p className="text-muted-foreground">
                {unreadCount > 0 ? `읽지 않은 알림 ${unreadCount}개` : "모든 알림을 확인했습니다"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <Button variant="outline" size="sm" onClick={markAllAsRead}>
                  <CheckCheck className="h-4 w-4 mr-2" />
                  모두 읽음
                </Button>
              )}
              <Button variant="ghost" size="icon">
                <Settings className="h-5 w-5" />
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-6">
            <TabsList className="grid grid-cols-4">
              <TabsTrigger value="all" className="gap-1">
                전체
                {unreadCount > 0 && (
                  <span className="ml-1 h-5 min-w-5 px-1.5 bg-primary text-primary-foreground text-xs rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="offers">제안/흥정</TabsTrigger>
              <TabsTrigger value="messages">메시지</TabsTrigger>
              <TabsTrigger value="activity">활동</TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Notification List */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {filteredNotifications.length === 0 ? (
              <div className="p-12 text-center">
                <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">알림이 없습니다</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-muted/50 transition-colors ${
                      !notification.read ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex gap-4">
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                          !notification.read ? "bg-primary/10" : "bg-muted"
                        }`}
                      >
                        {getTypeIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <h3
                              className={`font-medium ${
                                !notification.read ? "text-foreground" : "text-muted-foreground"
                              }`}
                            >
                              {notification.title}
                            </h3>
                            {getTypeBadge(notification.type)}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-muted-foreground">{notification.time}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={() => deleteNotification(notification.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{notification.message}</p>
                        {notification.property && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                            <Building2 className="h-3 w-3" />
                            <span>{notification.property}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <Link
                            href={notification.actionUrl}
                            className="text-sm text-primary hover:underline flex items-center gap-1"
                            onClick={() => markAsRead(notification.id)}
                          >
                            자세히 보기
                            <ChevronRight className="h-3 w-3" />
                          </Link>
                          {!notification.read && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-xs h-7"
                              onClick={() => markAsRead(notification.id)}
                            >
                              읽음 처리
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Load More */}
          {filteredNotifications.length > 0 && (
            <div className="text-center mt-6">
              <Button variant="outline">이전 알림 더보기</Button>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  )
}
