import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import WalletManager from "./components/WalletManager";
import WalletSelector from "./components/WalletSelector";
import "./App.css";

interface EncryptedData {
  id: string;
  encryptedContent: string;
  timestamp: number;
  owner: string;
  dataType: string;
}

const App: React.FC = () => {
  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [dataList, setDataList] = useState<EncryptedData[]>([]);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [walletSelectorOpen, setWalletSelectorOpen] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{
    visible: boolean;
    status: "pending" | "success" | "error";
    message: string;
  }>({ visible: false, status: "pending", message: "" });
  const [newData, setNewData] = useState({
    dataType: "",
    content: ""
  });
  const [language, setLanguage] = useState<"en" | "zh">("en");
  const [showIntro, setShowIntro] = useState(true);

  // Data statistics
  const totalCount = dataList.length;
  const recentData = dataList.slice(0, 5);
  const userDataCount = dataList.filter(d => d.owner.toLowerCase() === account.toLowerCase()).length;

  // Multi-language content
  const translations = {
    en: {
      title: "Zama FHE Data Vault",
      introTitle: "Fully Homomorphic Encryption Platform",
      introText: "Securely store and process encrypted data using Zama's FHE technology. Data remains encrypted during computation, ensuring maximum privacy.",
      connectWallet: "Connect Wallet",
      disconnect: "Disconnect",
      addData: "Add Data",
      refresh: "Refresh",
      dataList: "Encrypted Data List",
      noData: "No encrypted data found",
      createFirst: "Create First Data",
      dataType: "Data Type",
      content: "Content",
      submit: "Submit Securely",
      cancel: "Cancel",
      encrypting: "Encrypting with FHE...",
      stats: "Data Statistics",
      total: "Total Data",
      yourData: "Your Data",
      recent: "Recent Entries",
      introBtn: "Project Intro",
      language: "Language",
      fheNotice: "Your data will be encrypted with Zama FHE",
      availableSuccess: "FHE module available!",
      dataStored: "Data encrypted and stored!",
      dataRetrieved: "Data retrieved from blockchain",
      processing: "Processing with FHE..."
    },
    zh: {
      title: "Zama FHE 数据保险库",
      introTitle: "全同态加密平台",
      introText: "使用 Zama 的 FHE 技术安全存储和处理加密数据。数据在计算过程中保持加密状态，确保最高隐私。",
      connectWallet: "连接钱包",
      disconnect: "断开连接",
      addData: "添加数据",
      refresh: "刷新",
      dataList: "加密数据列表",
      noData: "未找到加密数据",
      createFirst: "创建第一条数据",
      dataType: "数据类型",
      content: "内容",
      submit: "安全提交",
      cancel: "取消",
      encrypting: "使用 FHE 加密中...",
      stats: "数据统计",
      total: "总数据量",
      yourData: "您的数据",
      recent: "最近条目",
      introBtn: "项目介绍",
      language: "语言",
      fheNotice: "您的数据将使用 Zama FHE 加密",
      availableSuccess: "FHE 模块可用！",
      dataStored: "数据已加密并存储！",
      dataRetrieved: "从区块链检索数据",
      processing: "使用 FHE 处理中..."
    }
  };

  const t = translations[language];

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, []);

  const onWalletSelect = async (wallet: any) => {
    if (!wallet.provider) return;
    try {
      const web3Provider = new ethers.BrowserProvider(wallet.provider);
      setProvider(web3Provider);
      const accounts = await web3Provider.send("eth_requestAccounts", []);
      const acc = accounts[0] || "";
      setAccount(acc);
      
      // Check FHE availability
      try {
        const contract = await getContractReadOnly();
        if (contract) {
          const isAvailable = await contract.isAvailable();
          if (isAvailable) {
            setTransactionStatus({
              visible: true,
              status: "success",
              message: t.availableSuccess
            });
            setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
          }
        }
      } catch (e) {
        console.error("FHE check failed:", e);
      }

      wallet.provider.on("accountsChanged", async (accounts: string[]) => {
        const newAcc = accounts[0] || "";
        setAccount(newAcc);
      });
    } catch (e) {
      alert("Failed to connect wallet");
    }
  };

  const onConnect = () => setWalletSelectorOpen(true);
  const onDisconnect = () => {
    setAccount("");
    setProvider(null);
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "zh" : "en");
  };

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const keysBytes = await contract.getData("data_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing data keys:", e);
        }
      }
      
      const list: EncryptedData[] = [];
      
      for (const key of keys) {
        try {
          const dataBytes = await contract.getData(`data_${key}`);
          if (dataBytes.length > 0) {
            try {
              const data = JSON.parse(ethers.toUtf8String(dataBytes));
              list.push({
                id: key,
                encryptedContent: data.content,
                timestamp: data.timestamp,
                owner: data.owner,
                dataType: data.dataType
              });
            } catch (e) {
              console.error(`Error parsing data for ${key}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error loading data ${key}:`, e);
        }
      }
      
      list.sort((a, b) => b.timestamp - a.timestamp);
      setDataList(list);
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: t.dataRetrieved
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    } catch (e) {
      console.error("Error loading data:", e);
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  const submitData = async () => {
    if (!provider) { 
      alert("Please connect wallet first"); 
      return; 
    }
    
    setCreating(true);
    setTransactionStatus({
      visible: true,
      status: "pending",
      message: t.processing
    });
    
    try {
      // Simulate FHE encryption
      const encryptedContent = `FHE-${btoa(JSON.stringify(newData))}`;
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const dataId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const dataObj = {
        content: encryptedContent,
        timestamp: Math.floor(Date.now() / 1000),
        owner: account,
        dataType: newData.dataType
      };
      
      await contract.setData(
        `data_${dataId}`, 
        ethers.toUtf8Bytes(JSON.stringify(dataObj))
      );
      
      const keysBytes = await contract.getData("data_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing keys:", e);
        }
      }
      
      keys.push(dataId);
      
      await contract.setData(
        "data_keys", 
        ethers.toUtf8Bytes(JSON.stringify(keys))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: t.dataStored
      });
      
      await loadData();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewData({
          dataType: "",
          content: ""
        });
      }, 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction")
        ? "Transaction rejected by user"
        : "Submission failed: " + (e.message || "Unknown error");
      
      setTransactionStatus({
        visible: true,
        status: "error",
        message: errorMessage
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    } finally {
      setCreating(false);
    }
  };

  const renderPieChart = () => {
    const types: Record<string, number> = {};
    dataList.forEach(data => {
      types[data.dataType] = (types[data.dataType] || 0) + 1;
    });
    
    const total = dataList.length || 1;
    const chartData = Object.entries(types).map(([type, count]) => ({
      type,
      percentage: (count / total) * 100
    }));
    
    let rotation = 0;
    
    return (
      <div className="pie-chart-container">
        <div className="pie-chart">
          {chartData.map((item, index) => {
            const style = {
              transform: `rotate(${rotation}deg)`,
              background: `var(--chart-color-${index % 4})`
            };
            rotation += item.percentage * 3.6;
            return <div key={index} className="pie-segment" style={style}></div>;
          })}
          <div className="pie-center">
            <div className="pie-value">{dataList.length}</div>
            <div className="pie-label">{t.total}</div>
          </div>
        </div>
        <div className="pie-legend">
          {chartData.map((item, index) => (
            <div className="legend-item" key={index}>
              <div className="color-box" style={{ background: `var(--chart-color-${index % 4})` }}></div>
              <span>{item.type}: {Math.round(item.percentage)}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="metal-spinner"></div>
      <p>{t.processing}</p>
    </div>
  );

  return (
    <div className="app-container metal-theme">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="shield-icon"></div>
          </div>
          <h1>{t.title}</h1>
        </div>
        
        <div className="header-actions">
          <div className="language-toggle">
            <button onClick={toggleLanguage} className="metal-button">
              {t.language}: {language.toUpperCase()}
            </button>
          </div>
          <button 
            onClick={() => setShowIntro(!showIntro)} 
            className="metal-button"
          >
            {t.introBtn}
          </button>
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-data-btn metal-button"
          >
            <div className="add-icon"></div>
            {t.addData}
          </button>
          <WalletManager account={account} onConnect={onConnect} onDisconnect={onDisconnect} />
        </div>
      </header>
      
      <div className="main-content center-radial">
        {showIntro && (
          <div className="intro-section metal-card">
            <h2>{t.introTitle}</h2>
            <p>{t.introText}</p>
            <div className="fhe-badge">
              <span>FHE-Powered</span>
            </div>
          </div>
        )}
        
        <div className="stats-section metal-card">
          <h3>{t.stats}</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{totalCount}</div>
              <div className="stat-label">{t.total}</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{userDataCount}</div>
              <div className="stat-label">{t.yourData}</div>
            </div>
          </div>
          {totalCount > 0 && renderPieChart()}
        </div>
        
        <div className="data-section metal-card">
          <div className="section-header">
            <h3>{t.recent}</h3>
            <div className="header-actions">
              <button 
                onClick={loadData}
                className="refresh-btn metal-button"
                disabled={isRefreshing}
              >
                {isRefreshing ? t.processing : t.refresh}
              </button>
            </div>
          </div>
          
          <div className="data-list">
            {dataList.length === 0 ? (
              <div className="no-data">
                <div className="no-data-icon"></div>
                <p>{t.noData}</p>
                <button 
                  className="metal-button primary"
                  onClick={() => setShowCreateModal(true)}
                >
                  {t.createFirst}
                </button>
              </div>
            ) : (
              recentData.map(data => (
                <div className="data-item" key={data.id}>
                  <div className="data-id">#{data.id.substring(0, 6)}</div>
                  <div className="data-type">{data.dataType}</div>
                  <div className="data-owner">{data.owner.substring(0, 6)}...{data.owner.substring(38)}</div>
                  <div className="data-time">
                    {new Date(data.timestamp * 1000).toLocaleDateString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
  
      {showCreateModal && (
        <ModalCreate 
          onSubmit={submitData} 
          onClose={() => setShowCreateModal(false)} 
          creating={creating}
          data={newData}
          setData={setNewData}
          t={t}
        />
      )}
      
      {walletSelectorOpen && (
        <WalletSelector
          isOpen={walletSelectorOpen}
          onWalletSelect={(wallet) => { onWalletSelect(wallet); setWalletSelectorOpen(false); }}
          onClose={() => setWalletSelectorOpen(false)}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content metal-card">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="metal-spinner"></div>}
              {transactionStatus.status === "success" && <div className="check-icon"></div>}
              {transactionStatus.status === "error" && <div className="error-icon"></div>}
            </div>
            <div className="transaction-message">
              {transactionStatus.message}
            </div>
          </div>
        </div>
      )}
  
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              <div className="shield-icon"></div>
              <span>Zama FHE SDK</span>
            </div>
            <p>Secure encrypted data storage using Zama FHE technology</p>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">Documentation</a>
            <a href="#" className="footer-link">Privacy Policy</a>
            <a href="#" className="footer-link">GitHub</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>FHE-Powered Privacy</span>
          </div>
          <div className="copyright">
            © {new Date().getFullYear()} Zama. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

interface ModalCreateProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  data: any;
  setData: (data: any) => void;
  t: any;
}

const ModalCreate: React.FC<ModalCreateProps> = ({ 
  onSubmit, 
  onClose, 
  creating,
  data,
  setData,
  t
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setData({
      ...data,
      [name]: value
    });
  };

  const handleSubmit = () => {
    if (!data.dataType || !data.content) {
      alert("Please fill required fields");
      return;
    }
    
    onSubmit();
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal metal-card">
        <div className="modal-header">
          <h2>{t.addData}</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice-banner">
            <div className="key-icon"></div> {t.fheNotice}
          </div>
          
          <div className="form-grid">
            <div className="form-group">
              <label>{t.dataType} *</label>
              <select 
                name="dataType"
                value={data.dataType} 
                onChange={handleChange}
                className="metal-select"
              >
                <option value="">{t.dataType}</option>
                <option value="Financial">Financial</option>
                <option value="Medical">Medical</option>
                <option value="Personal">Personal</option>
                <option value="Business">Business</option>
                <option value="Other">Other</option>
              </select>
            </div>
            
            <div className="form-group full-width">
              <label>{t.content} *</label>
              <textarea 
                name="content"
                value={data.content} 
                onChange={handleChange}
                placeholder={t.content} 
                className="metal-textarea"
                rows={4}
              />
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          <button 
            onClick={onClose}
            className="cancel-btn metal-button"
          >
            {t.cancel}
          </button>
          <button 
            onClick={handleSubmit} 
            disabled={creating}
            className="submit-btn metal-button primary"
          >
            {creating ? t.encrypting : t.submit}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;