"use client";

import { useState, useEffect } from "react";
import { useScrollOptimization } from "@/hooks/useScrollOptimization";
import AddAccountModal from "@/app/components/AddAccountModal";
import DeleteAccountModal from "@/app/components/DeleteAccountModal";
import EditAccountModal from "@/app/components/EditAccountModal";
import { withBasePath } from "@/lib/basePath";
import { LocationCode, useLocation } from "@/types/location";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface Account {
  id: string;
  username: string;
  role: string;
  isActive: boolean;
  locations: LocationCode[];
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
}

interface AccountDetail extends Account {
  password: string;
}

export default function TrainerManagementPage() {
  useScrollOptimization();
  const { isMobile } = useMobileDetection();
  const [showDetails, setShowDetails] = useState(!isMobile); // 移动端默认顯示列表，桌面端默认顯示詳情
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<AccountDetail | null>(
    null,
  );
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<AccountDetail | null>(
    null,
  );
  const [error, setError] = useState("");
  const {label} = useLocation();

  // 獲取教練列表
  const fetchTrainerAccounts = async () => {
    try {
      setIsLoadingAccounts(true);
      const response = await fetch(withBasePath("/api/accounts?role=trainer"));
      const result = await response.json();

      if (result.success) {
        setAccounts(result.data);
        // 如果有帳戶且没有选中的帳戶，默认选中第一个
        if (result.data.length > 0 && !selectedAccount) {
          handleSelectAccount(result.data[0].id);
        }
      } else {
        setError("獲取教練列表失敗");
      }
    } catch {
      setError("Server error");
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  // 獲取帳戶详细信息
  const handleSelectAccount = async (accountId: string) => {
    try {
      setIsLoadingDetail(true);
      const response = await fetch(withBasePath(`/api/accounts/${accountId}`));
      const result = await response.json();

      if (result.success) {
        setSelectedAccount(result.data);
        if (isMobile) {
          setShowDetails(true);
        }
      } else {
        setError("獲取帳戶詳情失敗");
      }
    } catch {
      setError("Server error");
    } finally {
      setIsLoadingDetail(false);
    }
  };


  // 添加帳戶成功回调
  const handleAddSuccess = () => {
    fetchTrainerAccounts(); // 重新獲取列表
  };

  // 刪除帳戶处理
  const handleDeleteClick = () => {
    if (selectedAccount) {
      setAccountToDelete(selectedAccount);
      setIsDeleteModalOpen(true);
    }
  };

  // 刪除帳戶成功回调
  const handleDeleteSuccess = () => {
    fetchTrainerAccounts(); // 重新獲取列表
    setSelectedAccount(null); // 清空选中的帳戶
  };

  // 修改帳戶处理
  const handleEditClick = () => {
    if (selectedAccount) {
      setAccountToEdit(selectedAccount);
      setIsEditModalOpen(true);
    }
  };

  // 修改帳戶成功回调
  const handleEditSuccess = () => {
    fetchTrainerAccounts(); // 重新獲取列表
    if (selectedAccount) {
      // 重新獲取选中帳戶的详细信息
      handleSelectAccount(selectedAccount.id);
    }
  };

  // 格式化日期
  const formatDate = (dateString: string) => {
    if (!dateString) return "從未登錄";
    return new Date(dateString).toLocaleString("zh-CN");
  };

  useEffect(() => {
    fetchTrainerAccounts();
  }, []);

  return (
    <div className="max-w-7xl mx-auto">
      {/* 頁面標題和添加按钮 */}
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">教練帳號管理</h1>
          <p className="mt-2 text-gray-600">
            管理系統教練帳號，包括查看詳情和新增教練
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleDeleteClick}
            disabled={!selectedAccount}
            className="bg-red-600 hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            刪除帳戶
          </button>
          <button
            onClick={handleEditClick}
            disabled={!selectedAccount}
            className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            修改帳戶
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
          >
            + 添加帳戶
          </button>
        </div>
      </div>

      {/* 錯誤提示 */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      {/* 主要内容区域 */}
      <div className="bg-white shadow-lg rounded-lg overflow-hidden">
        {/* 移动端标题栏 */}
        {isMobile && (
          <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              {showDetails ? "帳戶詳情" : "教練列表"}
            </h2>
            {showDetails && selectedAccount && (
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
          {/* 左侧 - 教練列表 */}
          <div
            className={`w-full lg:w-1/3 lg:border-r border-gray-200 ${isMobile ? (showDetails ? "hidden" : "block") : "block"}`}
          >
            {!isMobile && (
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  教練列表
                </h2>
                <p className="text-sm text-gray-600">
                  共 {accounts.length} 個教練
                </p>
              </div>
            )}

            <div className="overflow-y-auto max-h-80 lg:h-80">
              {isLoadingAccounts ? (
                <div className="flex items-center justify-center h-full">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                </div>
              ) : accounts.length === 0 ? (
                <div className="flex items-center justify-center h-full text-gray-500">
                  暫無教練帳戶
                </div>
              ) : (
                <div className="space-y-1 p-2">
                  {accounts.map((account) => (
                    <button
                      key={account.id}
                      onClick={() => handleSelectAccount(account.id)}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        selectedAccount?.id === account.id
                          ? "bg-green-50 border border-green-200 text-green-900"
                          : "hover:bg-gray-50 border border-transparent"
                      }`}
                    >
                      <div
                        className={`font-medium ${
                          selectedAccount?.id === account.id
                            ? "text-black"
                            : "text-gray-500"
                        }`}
                      >
                        {account.username}
                      </div>

                      <div
                        className={`text-sm ${
                          selectedAccount?.id === account.id
                            ? "text-black"
                            : "text-gray-500"
                        }`}
                      >
                        {account.isActive ? "活躍" : "已禁用"} · 創建於{" "}
                        {formatDate(account.createdAt).split(" ")[0]}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 右侧 - 帳戶詳情 */}
          <div
            className={`flex-1 border-t lg:border-t-0 lg:border-l border-gray-200 ${isMobile ? (showDetails ? "block" : "hidden") : "block"}`}
          >
            {!isMobile && (
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  帳戶詳情
                </h2>
              </div>
            )}

            <div className="p-6">
              {!selectedAccount ? (
                <div className="flex items-center justify-center min-h-64 lg:h-64 text-gray-500">
                  請從列表中選擇一個教練帳戶
                </div>
              ) : isLoadingDetail ? (
                <div className="flex items-center justify-center min-h-64 lg:h-64">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      帳號名
                    </label>
                    <div className="text-lg font-semibold text-gray-900">
                      {selectedAccount.username}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      密碼
                    </label>
                    <div className="font-mono text-gray-600 bg-gray-50 p-3 rounded-md break-all">
                      {selectedAccount.password}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      角色
                    </label>
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                      {selectedAccount.role === "trainer"
                        ? "教練"
                        : selectedAccount.role}
                    </span>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      地區權限
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {selectedAccount.locations &&
                      selectedAccount.locations.length > 0 ? (
                        selectedAccount.locations.map((location) => (
                          <span
                            key={location}
                            className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800"
                          >
                            {label(location)}
                          </span>
                        ))
                      ) : (
                        <span className="text-gray-500 text-sm">
                          無地區權限
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        創建時間
                      </label>
                      <div className="text-gray-600">
                        {formatDate(selectedAccount.createdAt)}
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        最後登錄
                      </label>
                      <div className="text-gray-600">
                        {formatDate(selectedAccount.lastLogin || "")}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 添加帳戶弹窗 */}
      <AddAccountModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleAddSuccess}
        defaultRole="trainer"
      />

      <DeleteAccountModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onSuccess={handleDeleteSuccess}
        account={accountToDelete}
        currentRole="trainer"
      />

      <EditAccountModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={handleEditSuccess}
        account={accountToEdit}
        currentRole="trainer"
      />
    </div>
  );
}
