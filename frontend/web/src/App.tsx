import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface TreasuryData {
  id: string;
  name: string;
  encryptedValue: string;
  publicValue1: number;
  publicValue2: number;
  description: string;
  creator: string;
  timestamp: number;
  isVerified: boolean;
  decryptedValue: number;
}

interface PerformanceMetric {
  label: string;
  value: number;
  change: number;
}

interface SystemNotification {
  id: number;
  title: string;
  message: string;
  time: string;
  priority: 'low' | 'medium' | 'high';
}

interface UserHistory {
  action: string;
  time: string;
  status: 'success' | 'pending' | 'failed';
  details: string;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [treasuryData, setTreasuryData] = useState<TreasuryData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingData, setCreatingData] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newTreasuryData, setNewTreasuryData] = useState({ 
    name: "", 
    value: "", 
    description: "" 
  });
  const [selectedData, setSelectedData] = useState<TreasuryData | null>(null);
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetric[]>([
    { label: "Rebalance Score", value: 0, change: 0 },
    { label: "Privacy Index", value: 0, change: 0 },
    { label: "FHE Coverage", value: 0, change: 0 },
    { label: "Audit Compliance", value: 0, change: 0 }
  ]);
  const [notifications, setNotifications] = useState<SystemNotification[]>([
    { id: 1, title: "System Online", message: "FHE protocol initialized", time: "10:30", priority: 'low' },
    { id: 2, title: "New Update", message: "Zama v2.1 deployed", time: "09:15", priority: 'medium' },
    { id: 3, title: "Warning", message: "Network congestion detected", time: "08:45", priority: 'high' }
  ]);
  const [userHistory, setUserHistory] = useState<UserHistory[]>([]);
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized) return;
      if (fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        console.error('Failed to initialize FHEVM:', error);
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
        updatePerformanceMetrics();
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setTreasuryData([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const dataList: TreasuryData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          dataList.push({
            id: businessId,
            name: businessData.name,
            encryptedValue: businessId,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0,
            description: businessData.description,
            creator: businessData.creator,
            timestamp: Number(businessData.timestamp),
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0
          });
        } catch (e) {
          console.error('Error loading business data:', e);
        }
      }
      
      setTreasuryData(dataList);
    } catch (e) {
      console.error('Failed to load data from blockchain:', e);
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setTreasuryData([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const updatePerformanceMetrics = () => {
    const newMetrics = [...performanceMetrics];
    newMetrics[0].value = Math.floor(Math.random() * 100);
    newMetrics[1].value = 85 + Math.floor(Math.random() * 15);
    newMetrics[2].value = treasuryData.filter(d => d.isVerified).length * 20;
    newMetrics[3].value = 70 + Math.floor(Math.random() * 30);
    setPerformanceMetrics(newMetrics);
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM initializing" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createTreasuryData = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingData(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating with FHE encryption..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const value = parseInt(newTreasuryData.value) || 0;
      const businessId = `treasury-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, value);
      
      const tx = await contract.createBusinessData(
        businessId,
        newTreasuryData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        0,
        0,
        newTreasuryData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      
      addUserHistory({
        action: "Create Treasury",
        status: "success",
        details: `Created ${newTreasuryData.name} with FHE encryption`
      });
      
      setTransactionStatus({ visible: true, status: "success", message: "Created successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewTreasuryData({ name: "", value: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected") 
        ? "Transaction rejected" 
        : "Creation failed";
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      
      addUserHistory({
        action: "Create Treasury",
        status: "failed",
        details: errorMessage
      });
      
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingData(false); 
    }
  };

  const handleDecryptClick = async (data: TreasuryData) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(data.id);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        addUserHistory({
          action: "Decrypt Data",
          status: "success",
          details: "Data already verified on-chain"
        });
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      addUserHistory({
        action: "Decrypt Data",
        status: "success",
        details: `Decrypted value: ${clearValue}`
      });
      
      setTransactionStatus({ visible: true, status: "success", message: "Decrypted successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      addUserHistory({
        action: "Decrypt Data",
        status: "failed",
        details: e.message || "Unknown error"
      });
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Decryption failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
  };

  const handleIsAvailable = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) throw new Error("No contract");
      
      const isAvailable = await contract.isAvailable();
      if (isAvailable) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "System available" 
        });
        
        addUserHistory({
          action: "Check System",
          status: "success",
          details: "FHE system operational"
        });
      }
      
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "System check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const addUserHistory = (history: UserHistory) => {
    const newHistory = {
      ...history,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setUserHistory(prev => [newHistory, ...prev.slice(0, 9)]);
  };

  const renderPerformanceChart = () => {
    return (
      <div className="performance-grid">
        {performanceMetrics.map((metric, index) => (
          <div className="metric-card" key={index}>
            <div className="metric-label">{metric.label}</div>
            <div className="metric-value">{metric.value}%</div>
            <div className={`metric-change ${metric.change >= 0 ? 'positive' : 'negative'}`}>
              {metric.change >= 0 ? '+' : ''}{metric.change}%
            </div>
            <div className="metric-bar">
              <div 
                className="bar-fill" 
                style={{ width: `${metric.value}%` }}
              ></div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderFHEProcess = () => {
    return (
      <div className="fhe-process">
        <div className="process-step">
          <div className="step-icon">1</div>
          <div className="step-content">
            <h4>Encryption</h4>
            <p>Integer data encrypted with FHE 🔐</p>
          </div>
        </div>
        <div className="process-arrow">→</div>
        <div className="process-step">
          <div className="step-icon">2</div>
          <div className="step-content">
            <h4>Storage</h4>
            <p>Encrypted data stored on-chain</p>
          </div>
        </div>
        <div className="process-arrow">→</div>
        <div className="process-step">
          <div className="step-icon">3</div>
          <div className="step-content">
            <h4>Decryption</h4>
            <p>Client-side decryption via relayer-sdk</p>
          </div>
        </div>
        <div className="process-arrow">→</div>
        <div className="process-step">
          <div className="step-icon">4</div>
          <div className="step-content">
            <h4>Verification</h4>
            <p>On-chain proof validation</p>
          </div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="loading-spinner"></div>
      <p>Loading Ghost Treasury...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-section">
          <div className="logo-icon">⚡</div>
          <h1>Ghost Treasury Pro</h1>
        </div>
        
        <div className="header-actions">
          <button 
            className="notification-btn"
            onClick={() => setShowNotificationPanel(!showNotificationPanel)}
          >
            <span className="notification-icon">🔔</span>
            {notifications.length > 0 && (
              <span className="notification-badge">{notifications.length}</span>
            )}
          </button>
          
          <button 
            onClick={handleIsAvailable} 
            className="check-btn"
          >
            System Check
          </button>
          
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
          >
            + New Treasury
          </button>
          
          <div className="wallet-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>

      {showNotificationPanel && (
        <div className="notification-panel">
          <div className="panel-header">
            <h3>System Notifications</h3>
            <button 
              className="close-panel"
              onClick={() => setShowNotificationPanel(false)}
            >
              ×
            </button>
          </div>
          <div className="notification-list">
            {notifications.map((note) => (
              <div className={`notification-item ${note.priority}`} key={note.id}>
                <div className="note-header">
                  <span className="note-title">{note.title}</span>
                  <span className="note-time">{note.time}</span>
                </div>
                <div className="note-message">{note.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="dashboard-layout">
        <aside className="sidebar">
          <nav className="sidebar-nav">
            <div className="nav-section">
              <h3>Navigation</h3>
              <button className="nav-btn active">Dashboard</button>
              <button className="nav-btn">Treasuries</button>
              <button className="nav-btn">FHE Audit</button>
              <button className="nav-btn">Rebalancer</button>
              <button className="nav-btn">Performance</button>
            </div>
            
            <div className="nav-section">
              <h3>Operations</h3>
              <button className="nav-btn">Create</button>
              <button className="nav-btn">Encrypt</button>
              <button className="nav-btn">Decrypt</button>
              <button className="nav-btn">Verify</button>
            </div>
          </nav>

          {userHistory.length > 0 && (
            <div className="history-section">
              <h3>Recent History</h3>
              <div className="history-list">
                {userHistory.map((history, index) => (
                  <div className={`history-item ${history.status}`} key={index}>
                    <div className="history-action">{history.action}</div>
                    <div className="history-details">{history.details}</div>
                    <div className="history-time">{history.time}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="main-content">
          <div className="dashboard-header">
            <h2>FHE Protected Dashboard</h2>
            <div className="header-stats">
              <div className="stat-item">
                <span className="stat-label">Active Treasuries</span>
                <span className="stat-value">{treasuryData.length}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">FHE Verified</span>
                <span className="stat-value">{treasuryData.filter(d => d.isVerified).length}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Privacy Score</span>
                <span className="stat-value">98%</span>
              </div>
            </div>
          </div>

          <section className="dashboard-section">
            <div className="section-header">
              <h3>Performance Metrics</h3>
              <button 
                onClick={loadData} 
                className="refresh-btn" 
                disabled={isRefreshing}
              >
                {isRefreshing ? "..." : "Refresh"}
              </button>
            </div>
            {renderPerformanceChart()}
          </section>

          <section className="dashboard-section">
            <div className="section-header">
              <h3>FHE Encryption Process</h3>
            </div>
            {renderFHEProcess()}
          </section>

          <section className="dashboard-section">
            <div className="section-header">
              <h3>Treasury Data</h3>
              <div className="section-actions">
                <button 
                  onClick={handleCreateClick} 
                  className={`action-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                >
                  + Add Encrypted
                </button>
              </div>
            </div>

            {!isConnected && (
              <div className="connect-notice">
                <div className="notice-icon">🔐</div>
                <div className="notice-content">
                  <h4>Wallet Required</h4>
                  <p>Connect wallet for FHE operations</p>
                </div>
              </div>
            )}

            <div className="data-table">
              {treasuryData.length === 0 ? (
                <div className="empty-state">
                  <p>No treasury data found</p>
                  <button 
                    className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
                    onClick={handleCreateClick}
                  >
                    {!isConnected ? "Connect Wallet" : "Create First"}
                  </button>
                </div>
              ) : treasuryData.map((data, index) => (
                <div 
                  className={`data-row ${selectedData?.id === data.id ? "selected" : ""} ${data.isVerified ? "verified" : ""}`} 
                  key={index}
                  onClick={() => setSelectedData(data)}
                >
                  <div className="row-main">
                    <div className="data-name">{data.name}</div>
                    <div className="data-status">
                      {data.isVerified ? (
                        <span className="status-badge verified">✅ Verified</span>
                      ) : (
                        <span className="status-badge pending">🔒 Encrypted</span>
                      )}
                    </div>
                  </div>
                  <div className="row-details">
                    <div className="detail-item">
                      <span>Value:</span>
                      <span>{data.isVerified ? data.decryptedValue : "🔒 Encrypted"}</span>
                    </div>
                    <div className="detail-item">
                      <span>Created:</span>
                      <span>{new Date(data.timestamp * 1000).toLocaleDateString()}</span>
                    </div>
                    <div className="detail-item">
                      <span>Creator:</span>
                      <span>{data.creator.substring(0, 6)}...{data.creator.substring(38)}</span>
                    </div>
                  </div>
                  {!data.isVerified && isConnected && isInitialized && (
                    <button 
                      className="decrypt-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDecryptClick(data);
                      }}
                    >
                      Decrypt
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {showCreateModal && (
        <CreateModal 
          onSubmit={createTreasuryData} 
          onClose={() => setShowCreateModal(false)} 
          creating={creatingData || isEncrypting}
          data={newTreasuryData} 
          setData={setNewTreasuryData}
        />
      )}

      {selectedData && (
        <DetailModal 
          data={selectedData} 
          onClose={() => setSelectedData(null)} 
          onDecrypt={() => handleDecryptClick(selectedData)}
          isDecrypting={fheIsDecrypting}
          isConnected={isConnected}
          isFhevmInitialized={isInitialized && !fhevmInitializing}
        />
      )}

      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="loading-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
    </div>
  );
};

const CreateModal: React.FC<{
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  data: any;
  setData: (data: any) => void;
}> = ({ onSubmit, onClose, creating, data, setData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name === 'value') {
      const intValue = value.replace(/[^\d]/g, '');
      setData({ ...data, [name]: intValue });
    } else {
      setData({ ...data, [name]: value });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal">
        <div className="modal-header">
          <h2>Create Encrypted Treasury</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice">
            <strong>FHE 🔐 Encryption</strong>
            <p>Integer value encrypted with Zama FHE</p>
          </div>
          
          <div className="form-group">
            <label>Treasury Name *</label>
            <input 
              type="text" 
              name="name" 
              value={data.name} 
              onChange={handleChange} 
              placeholder="Enter name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Encrypted Value (Integer) *</label>
            <input 
              type="number" 
              name="value" 
              value={data.value} 
              onChange={handleChange} 
              placeholder="Enter integer value..." 
              step="1"
              min="0"
            />
            <div className="form-hint">FHE Encrypted Integer</div>
          </div>
          
          <div className="form-group">
            <label>Description</label>
            <textarea 
              name="description" 
              value={data.description} 
              onChange={handleChange} 
              placeholder="Enter description..." 
              rows={3}
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || !data.name || !data.value} 
            className="submit-btn"
          >
            {creating ? "Encrypting..." : "Create"}
          </button>
        </div>
      </div>
    </div>
  );
};

const DetailModal: React.FC<{
  data: TreasuryData;
  onClose: () => void;
  onDecrypt: () => void;
  isDecrypting: boolean;
  isConnected: boolean;
  isFhevmInitialized: boolean;
}> = ({ data, onClose, onDecrypt, isDecrypting, isConnected, isFhevmInitialized }) => {
  return (
    <div className="modal-overlay">
      <div className="detail-modal">
        <div className="modal-header">
          <h2>Treasury Details</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="data-info">
            <div className="info-item">
              <span>Name:</span>
              <strong>{data.name}</strong>
            </div>
            <div className="info-item">
              <span>Creator:</span>
              <strong>{data.creator}</strong>
            </div>
            <div className="info-item">
              <span>Created:</span>
              <strong>{new Date(data.timestamp * 1000).toLocaleString()}</strong>
            </div>
            <div className="info-item">
              <span>Status:</span>
              <strong className={data.isVerified ? "verified" : "encrypted"}>
                {data.isVerified ? "✅ Verified" : "🔒 Encrypted"}
              </strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>Encrypted Data</h3>
            
            <div className="data-display">
              <div className="display-label">Value:</div>
              <div className="display-value">
                {data.isVerified ? 
                  `${data.decryptedValue} (Decrypted)` : 
                  "🔒 FHE Encrypted Integer"
                }
              </div>
              {!isConnected ? (
                <button 
                  className="action-btn disabled"
                  title="Connect wallet to decrypt"
                >
                  Connect to Decrypt
                </button>
              ) : !isFhevmInitialized ? (
                <button 
                  className="action-btn disabled"
                  title="FHEVM initializing"
                >
                  Initializing...
                </button>
              ) : (
                <button 
                  className={`action-btn ${data.isVerified ? 'verified' : ''}`}
                  onClick={onDecrypt} 
                  disabled={isDecrypting}
                >
                  {isDecrypting ? "Decrypting..." : data.isVerified ? "✅ Verified" : "Decrypt"}
                </button>
              )}
            </div>
            
            <div className="fhe-info">
              <div className="info-icon">🔐</div>
              <div className="info-content">
                <strong>FHE Protection</strong>
                <p>Data encrypted with Zama FHE. Click decrypt for verification.</p>
              </div>
            </div>
          </div>
          
          {data.isVerified && (
            <div className="verified-section">
              <h3>Verified Data</h3>
              <div className="verified-content">
                <div className="verified-item">
                  <span>Decrypted Value:</span>
                  <strong>{data.decryptedValue}</strong>
                </div>
                <div className="verified-badge">On-chain Verified</div>
              </div>
            </div>
          )}
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Close</button>
          {!data.isVerified && isConnected && isFhevmInitialized && (
            <button 
              onClick={onDecrypt} 
              disabled={isDecrypting}
              className="decrypt-btn"
            >
              {isDecrypting ? "Processing..." : "Verify"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default App;