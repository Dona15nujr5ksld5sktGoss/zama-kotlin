# Zama FHE Kotlin Multiplatform SDK Smart Contract

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract ZamaFHEKotlinSDK is SepoliaConfig {
    struct EncryptedData {
        uint256 id;
        euint32 encryptedValue1;
        euint32 encryptedValue2;
        euint32 encryptedValue3;
        uint256 timestamp;
    }

    struct DecryptedData {
        string value1;
        string value2;
        string value3;
        bool revealed;
    }

    uint256 public dataCount;
    mapping(uint256 => EncryptedData) public encryptedDataset;
    mapping(uint256 => DecryptedData) public decryptedDataset;

    mapping(string => euint32) private encryptedValueCount;
    string[] private valueKeys;

    mapping(uint256 => uint256) private requestToDataId;

    event DataSubmitted(uint256 indexed id, uint256 timestamp);
    event DecryptionInitiated(uint256 indexed id);
    event DataDecrypted(uint256 indexed id);

    modifier onlySubmitter(uint256 dataId) {
        _;
    }

    function submitEncryptedData(
        euint32 value1,
        euint32 value2,
        euint32 value3
    ) public {
        dataCount += 1;
        uint256 newId = dataCount;

        encryptedDataset[newId] = EncryptedData({
            id: newId,
            encryptedValue1: value1,
            encryptedValue2: value2,
            encryptedValue3: value3,
            timestamp: block.timestamp
        });

        decryptedDataset[newId] = DecryptedData({
            value1: "",
            value2: "",
            value3: "",
            revealed: false
        });

        emit DataSubmitted(newId, block.timestamp);
    }

    function requestDecryption(uint256 dataId) public onlySubmitter(dataId) {
        EncryptedData storage data = encryptedDataset[dataId];
        require(!decryptedDataset[dataId].revealed, "Already decrypted");

        bytes32 ;
        ciphertexts[0] = FHE.toBytes32(data.encryptedValue1);
        ciphertexts[1] = FHE.toBytes32(data.encryptedValue2);
        ciphertexts[2] = FHE.toBytes32(data.encryptedValue3);

        uint256 reqId = FHE.requestDecryption(ciphertexts, this.decryptData.selector);
        requestToDataId[reqId] = dataId;

        emit DecryptionInitiated(dataId);
    }

    function decryptData(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory proof
    ) public {
        uint256 dataId = requestToDataId[requestId];
        require(dataId != 0, "Invalid request");

        EncryptedData storage eData = encryptedDataset[dataId];
        DecryptedData storage dData = decryptedDataset[dataId];
        require(!dData.revealed, "Already revealed");

        FHE.checkSignatures(requestId, cleartexts, proof);

        string[] memory results = abi.decode(cleartexts, (string[]));
        dData.value1 = results[0];
        dData.value2 = results[1];
        dData.value3 = results[2];
        dData.revealed = true;

        if (!FHE.isInitialized(encryptedValueCount[dData.value1])) {
            encryptedValueCount[dData.value1] = FHE.asEuint32(0);
            valueKeys.push(dData.value1);
        }
        encryptedValueCount[dData.value1] = FHE.add(
            encryptedValueCount[dData.value1],
            FHE.asEuint32(1)
        );

        emit DataDecrypted(dataId);
    }

    function getDecryptedData(uint256 dataId) public view returns (
        string memory value1,
        string memory value2,
        string memory value3,
        bool revealed
    ) {
        DecryptedData storage d = decryptedDataset[dataId];
        return (d.value1, d.value2, d.value3, d.revealed);
    }

    function getEncryptedValueCount(string memory key) public view returns (euint32) {
        return encryptedValueCount[key];
    }

    function requestValueCountDecryption(string memory key) public {
        euint32 count = encryptedValueCount[key];
        require(FHE.isInitialized(count), "Key not found");

        bytes32 ;
        ciphertexts[0] = FHE.toBytes32(count);

        uint256 reqId = FHE.requestDecryption(ciphertexts, this.decryptValueCount.selector);
        requestToDataId[reqId] = bytes32ToUint(keccak256(abi.encodePacked(key)));
    }

    function decryptValueCount(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory proof
    ) public {
        uint256 keyHash = requestToDataId[requestId];
        string memory key = getKeyFromHash(keyHash);

        FHE.checkSignatures(requestId, cleartexts, proof);

        uint32 count = abi.decode(cleartexts, (uint32));
    }

    function bytes32ToUint(bytes32 b) private pure returns (uint256) {
        return uint256(b);
    }

    function getKeyFromHash(uint256 hash) private view returns (string memory) {
        for (uint i = 0; i < valueKeys.length; i++) {
            if (bytes32ToUint(keccak256(abi.encodePacked(valueKeys[i]))) == hash) {
                return valueKeys[i];
            }
        }
        revert("Key not found");
    }
}
