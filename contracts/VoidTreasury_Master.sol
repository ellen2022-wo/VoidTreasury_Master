pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract GhostTreasuryRebalancerProMaster is ZamaEthereumConfig {
    
    struct TreasuryData {
        string name;                    
        euint32 encryptedBalance;        
        uint256 publicValue1;          
        uint256 publicValue2;          
        string description;            
        address creator;               
        uint256 timestamp;             
        uint32 decryptedBalance; 
        bool isVerified; 
    }
    

    mapping(string => TreasuryData) public treasuryData;
    
    string[] public treasuryIds;
    
    event TreasuryDataCreated(string indexed treasuryId, address indexed creator);
    event DecryptionVerified(string indexed treasuryId, uint32 decryptedBalance);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createTreasuryData(
        string calldata treasuryId,
        string calldata name,
        externalEuint32 encryptedBalance,
        bytes calldata inputProof,
        uint256 publicValue1,
        uint256 publicValue2,
        string calldata description
    ) external {
        require(bytes(treasuryData[treasuryId].name).length == 0, "Treasury data already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedBalance, inputProof)), "Invalid encrypted input");
        
        treasuryData[treasuryId] = TreasuryData({
            name: name,
            encryptedBalance: FHE.fromExternal(encryptedBalance, inputProof),
            publicValue1: publicValue1,
            publicValue2: publicValue2,
            description: description,
            creator: msg.sender,
            timestamp: block.timestamp,
            decryptedBalance: 0,
            isVerified: false
        });
        
        FHE.allowThis(treasuryData[treasuryId].encryptedBalance);
        
        FHE.makePubliclyDecryptable(treasuryData[treasuryId].encryptedBalance);
        
        treasuryIds.push(treasuryId);
        
        emit TreasuryDataCreated(treasuryId, msg.sender);
    }
    
    function verifyDecryption(
        string calldata treasuryId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(treasuryData[treasuryId].name).length > 0, "Treasury data does not exist");
        require(!treasuryData[treasuryId].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(treasuryData[treasuryId].encryptedBalance);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        treasuryData[treasuryId].decryptedBalance = decodedValue;
        treasuryData[treasuryId].isVerified = true;
        
        emit DecryptionVerified(treasuryId, decodedValue);
    }
    
    function getEncryptedBalance(string calldata treasuryId) external view returns (euint32) {
        require(bytes(treasuryData[treasuryId].name).length > 0, "Treasury data does not exist");
        return treasuryData[treasuryId].encryptedBalance;
    }
    
    function getTreasuryData(string calldata treasuryId) external view returns (
        string memory name,
        uint256 publicValue1,
        uint256 publicValue2,
        string memory description,
        address creator,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedBalance
    ) {
        require(bytes(treasuryData[treasuryId].name).length > 0, "Treasury data does not exist");
        TreasuryData storage data = treasuryData[treasuryId];
        
        return (
            data.name,
            data.publicValue1,
            data.publicValue2,
            data.description,
            data.creator,
            data.timestamp,
            data.isVerified,
            data.decryptedBalance
        );
    }
    
    function getAllTreasuryIds() external view returns (string[] memory) {
        return treasuryIds;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}