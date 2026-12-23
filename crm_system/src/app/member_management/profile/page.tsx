"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useScrollOptimization } from "@/hooks/useScrollOptimization";
import { withBasePath } from "@/lib/basePath";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { useLocation } from "@/types/location";

interface Member {
  id: string;
  username: string;
  memberName: string;
  phone: string;
  quota: number;
  trainerIntroducer: string;
  renewalCount: number;
  isActive: boolean;
  createdAt: string;
  lastLogin?: string;
}

interface AttendanceRecord {
  id: string;
  name: string;
  contactInfo: string;
  location: string;
  activity: string;
  status: string;
  createdAt: string;
}

export default function MemberProfilePage() {
  const { user } = useAuth();
  useScrollOptimization();
  const { isMobile } = useMobileDetection();
  const [showDetails, setShowDetails] = useState(!isMobile); // 移动端默认顯示列表，桌面端默认顯示詳情
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(true);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [newQuota, setNewQuota] = useState("");
  const [isUpdatingQuota, setIsUpdatingQuota] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const { label } = useLocation();
  // 獲取會員列表
  const fetchMembers = async () => {
    try {
      setIsLoadingMembers(true);
      const response = await fetch(withBasePath("/api/accounts?role=member"));
      const result = await response.json();

      if (result.success) {
        const sortedMembers = [...result.data].sort((a, b) => {
          const aInactive = !a.isActive || a.quota === 0 ? 1 : 0;
          const bInactive = !b.isActive || b.quota === 0 ? 1 : 0;
          return aInactive - bInactive;
        });

        setMembers(sortedMembers);
        // 如果有會員且没有选中的會員，默认选中第一个
        if (sortedMembers.length > 0 && !selectedMember) {
          setSelectedMember(sortedMembers[0]);
          fetchMemberAttendance(sortedMembers[0]);
        }
      } else {
        setError("獲取會員列表失敗");
      }
    } catch (error) {
      setError("Server error");
    } finally {
      setIsLoadingMembers(false);
    }
  };

  // 獲取會員出席記錄
  const fetchMemberAttendance = async (member: Member) => {
    try {
      setIsLoadingRecords(true);
      // 通过姓名和联系方式查找出席記錄
      const response = await fetch(withBasePath(
        `/api/attendance/by-member?name=${encodeURIComponent(member.memberName)}&contact=${encodeURIComponent(member.phone)}`,
      ));
      const result = await response.json();
      if (result.success) {
        setAttendanceRecords(result.data[0]);
      } else {
        setAttendanceRecords([]);
      }
    } catch (error) {
      setAttendanceRecords([]);
    } finally {
      setIsLoadingRecords(false);
    }
  };

  // 選擇會員
  const handleSelectMember = async (member: Member) => {
    setSelectedMember(member);
    if (isMobile) {
      setShowDetails(true);
    }
    setNewQuota("");
    fetchMemberAttendance(member);
    setError("");
    setSuccessMessage("");

    // 獲取會員的最新詳細信息，確保quota是最新的
    try {
      const response = await fetch(withBasePath(`/api/accounts/${member.id}`));
      const result = await response.json();

      if (result.success && result.data) {
        const updatedMember = {
          ...member,
          quota: result.data.quota || 0,
          renewalCount: result.data.renewalCount || 0,
          addedTickets: result.data.addedTickets || 0,
          usedTickets: result.data.usedTickets || 0,
          initialTickets: result.data.initialTickets || 0,
        };
        setSelectedMember(updatedMember);
        // 同時更新會員列表中的數據
        setMembers(
          members.map((m) => (m.id === member.id ? updatedMember : m)),
        );
      }
    } catch (error) {
      console.error("獲取會員詳細信息失敗:", error);
      // 如果獲取失敗，仍然使用原有數據
    }
  };

  // 更新配额
  const handleUpdateQuota = async () => {
    if (!selectedMember) return;

    const quotaValue = parseInt(newQuota);
    if (isNaN(quotaValue)) {
      setError("請輸入有效的數字");
      return;
    }

    // 檢查減少配額後是否會變為負數
    if (quotaValue < 0 && Math.abs(quotaValue) > selectedMember.quota) {
      setError(
        `無法減少 ${Math.abs(quotaValue)} 個配額，當前只有 ${selectedMember.quota} 個配額`,
      );
      return;
    }

    try {
      setIsUpdatingQuota(true);

      const response = await fetch(
        withBasePath(`/api/accounts/${selectedMember.id}/quota`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ quota: quotaValue }),
        },
      );

      const result = await response.json();

      if (result.success && result.data) {
        const updatedMember = {
          ...selectedMember,
          quota: result.data.quota, // 使用API返回的實際quota值
          renewalCount: result.data.renewalCount || 0, // 使用API返回的實際renewalCount值
          addedTickets: result.data.addedTickets || 0,
          usedTickets: result.data.usedTickets || 0,
          initialTickets: result.data.initialTickets || 0,
        };
        setSelectedMember(updatedMember);
        setMembers(
          members.map((m) => (m.id === selectedMember.id ? updatedMember : m)),
        );
        const operation = quotaValue >= 0 ? "增加" : "減少";
        const amount = Math.abs(quotaValue);
        setSuccessMessage(
          `配额${operation}成功！${operation}了 ${amount} 個配額，當前剩餘配額: ${result.data.quota}`,
        );
        setError("");
        // 更新輸入框顯示為新的配額值
        setNewQuota("");
      } else {
        console.error("API返回錯誤:", result);
        setError(result.message || "更新配额失敗");
        if (result.error) {
          console.error("詳細錯誤:", result.error);
        }
      }
    } catch (error) {
      console.error("網絡錯誤:", error);
      setError("Server error");
    } finally {
      setIsUpdatingQuota(false);
    }
  };

  // 格式化日期
  const formatDate = (dateString: string) => {
    if (!dateString) return "无紀錄";
    return new Date(dateString).toLocaleString("zh-CN");
  };

  // 格式化日期（仅日期）
  const formatDateOnly = (dateString: string) => {
    if (!dateString) return "无紀錄";
    return new Date(dateString).toLocaleDateString("zh-CN");
  };

  useEffect(() => {
    fetchMembers();
  }, []);

  // 清除消息
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  return (
    <div className="max-w-7xl mx-auto">
      {/* 頁面標題 */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">續卡管理</h1>
        <p className="mt-2 text-gray-600">
          查看和管理會員續卡、配額以及出席紀錄
        </p>
      </div>

      {/* 錯誤和成功提示 */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {successMessage && (
        <div className="mb-6 bg-green-50 border border-green-200 rounded-md p-4">
          <p className="text-sm text-green-600">{successMessage}</p>
        </div>
      )}

      {/* 主要内容区域 */}
      {/* 主要内容区域 */}
      <div className="bg-white shadow-lg rounded-lg overflow-hidden">
        {/* 移动端标题栏 */}
        {isMobile && (
          <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {showDetails ? "會員詳情" : "會員列表"}
            </h2>
            {showDetails && selectedMember && (
              <button
                onClick={() => setShowDetails(false)}
                className="text-gray-600 hover:text-gray-900 flex items-center"
              >
                <svg
                  className="w-5 h-5 mr-1"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                返回列表
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col lg:flex-row min-h-96">
          {/* 左侧 - 會員列表 */}
          <div
            className={`w-full lg:w-1/3 lg:border-r border-gray-200 ${isMobile ? (showDetails ? "hidden" : "block") : "block"}`}
          >
            {!isMobile && (
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  會員列表
                </h2>
                <p className="text-sm text-gray-600">
                  共 {members.length} 位會員
                </p>
              </div>
            )}

            <div className="overflow-y-auto max-h-96">
              {isLoadingMembers ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : members.length === 0 ? (
                <div className="flex items-center justify-center h-32 text-gray-500">
                  暫無會員資料
                </div>
              ) : (
                <div className="space-y-1 p-2">
                  {members.map((member) => (
                    <button
                      key={member.id}
                      onClick={() => handleSelectMember(member)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        selectedMember?.id === member.id
                          ? "bg-blue-50 border border-blue-200 text-blue-900"
                          : "hover:bg-gray-50 border border-transparent"
                      }`}
                    >
                      <div
                        className={
                          selectedMember?.id === member.id
                            ? "text-black"
                            : "text-gray-500"
                        }
                      >
                        <div className="font-medium">{member.memberName}</div>

                        <div className="text-sm">
                          配額: {member.quota} · 續卡:{" "}
                          {member.renewalCount || 0}次 ·{" "}
                          {member.isActive && member.quota > 0
                            ? "活躍"
                            : "已禁用"}
                        </div>

                        <div className="text-xs">{member.phone}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 右侧 - 會員詳情和配额管理 */}
          <div
            className={`flex-1 flex-col min-w-0 border-t lg:border-t-0 lg:border-l border-gray-200 ${isMobile ? (showDetails ? "flex" : "hidden") : "flex"}`}
          >
            {!selectedMember ? (
              <div className="flex items-center justify-center min-h-64 lg:h-96 text-gray-500">
                請從列表中選擇一位會員
              </div>
            ) : (
              <>
                {/* 會員基本信息 */}
                <div className="p-4 sm:p-6 border-b border-gray-200">
                  <div className="flex justify-between items-start gap-3 mb-6">
                    <h2 className="text-xl font-semibold text-gray-900 break-all">
                      {selectedMember.memberName}
                    </h2>
                    <span
                      className={`shrink-0 px-3 py-1 rounded-full text-sm font-medium ${
                        selectedMember.isActive && selectedMember.quota > 0
                          ? "bg-green-100 text-green-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {selectedMember.isActive && selectedMember.quota > 0
                        ? "活躍"
                        : "已禁用"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        電話號碼
                      </label>
                      <div className="text-gray-900">
                        {selectedMember.phone}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        教練介紹人
                      </label>
                      <div className="text-gray-900 break-words">
                        {selectedMember.trainerIntroducer}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        帳號名
                      </label>
                      <div className="text-gray-900 break-all">
                        {selectedMember.username}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        續卡次數
                      </label>
                      <div className="text-gray-900">
                        {selectedMember.renewalCount || 0} 次
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        加入時間
                      </label>
                      <div className="text-gray-900">
                        {formatDateOnly(selectedMember.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* 配额管理 */}
                  <div className="mt-6 p-3 sm:p-4 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">
                          配額管理
                        </h3>
                        <p className="text-sm text-gray-600">
                          當前剩餘配額:{" "}
                          <span className="font-semibold text-blue-600">
                            {selectedMember.quota}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <input
                        type="number"
                        value={newQuota}
                        onChange={(e) => setNewQuota(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
                        placeholder="輸入數字添加配額，'-'號減少配額"
                      />
                      <button
                        onClick={handleUpdateQuota}
                        disabled={
                          isUpdatingQuota || !newQuota || newQuota === "0"
                        }
                        className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-md font-medium transition-colors"
                      >
                        {isUpdatingQuota ? "更新中..." : "更新配額"}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 出席記錄 */}
                <div className="flex-1 p-4 sm:p-6">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">
                      出席記錄
                    </h3>
                    <span className="text-sm text-gray-600">
                      共 {attendanceRecords.length} 條記錄
                    </span>
                  </div>

                  <div className="overflow-y-auto max-h-64">
                    {isLoadingRecords ? (
                      <div className="flex items-center justify-center h-32">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                      </div>
                    ) : attendanceRecords.length === 0 ? (
                      <div className="flex items-center justify-center h-32 text-gray-500">
                        暫無出席記錄
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {attendanceRecords.map((record) => (
                          <div
                            key={record.id}
                            className="border border-gray-200 rounded-lg p-3 sm:p-4"
                          >
                            <div className="flex justify-between items-start gap-3 mb-2">
                              <div className="font-medium text-gray-900 break-words min-w-0">
                                {record.activity}
                              </div>
                              <span
                                className={`shrink-0 px-2 py-1 rounded-full text-xs font-medium ${
                                  record.status === "出席"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-yellow-100 text-yellow-800"
                                }`}
                              >
                                {record.status || ""}
                              </span>
                            </div>
                            <div className="text-sm text-gray-600 space-y-1">
                              <div>地點: {label(record.location)}</div>
                              <div className="break-words">
                                聯絡方式: {record.contactInfo}
                              </div>
                              <div>時間: {formatDate(record.createdAt)}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
