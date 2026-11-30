// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {VmSafe} from "forge-std/Vm.sol";
import {ProxyAdmin} from "@openzeppelin/contracts/proxy/transparent/ProxyAdmin.sol";
import {ITransparentUpgradeableProxy} from "@openzeppelin/contracts/proxy/transparent/TransparentUpgradeableProxy.sol";
import {ERC1967Utils} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Utils.sol";
import {Market} from "../src/Market.sol";

/// @notice 이미 배포한 Market 프록시의 "로직"만 새 버전으로 바꾼다. 판매글·거래·보관 중인 돈은 그대로 남는다.
/// @dev 실행 (프록시를 배포한 지갑만 가능 — 그 지갑이 ProxyAdmin의 주인):
///   Anvil: forge script script/UpgradeMarket.s.sol --rpc-url anvil --broadcast --private-key <Anvil 0번 키>
///   마루 : forge script script/UpgradeMarket.s.sol --rpc-url maroo --account dev --broadcast --with-gas-price 10000gwei
///
///   왜 가능한가? 프록시는 "데이터 보관함"이고, 코드는 로직 주소에 위임(delegatecall)한다.
///   로직 주소만 바꾸면 같은 데이터로 새 코드가 돈다. 단, 새 버전에서 저장 변수의 순서를 바꾸면 데이터가 깨지므로
///   변수는 맨 뒤(__gap 자리)에만 추가해야 한다.
contract UpgradeMarket is Script {
    function run() external {
        require(
            msg.sender != DEFAULT_SENDER,
            unicode"--private-key 또는 --account 를 붙여 실행하세요. 지금은 Foundry 기본 계정으로 모의 실행 중입니다."
        );

        string memory path = string.concat("./deployments/", vm.toString(block.chainid), ".json");
        string memory json = vm.readFile(path);
        address proxy = vm.parseJsonAddress(json, ".Market");
        uint256 startBlock = vm.parseJsonUint(json, ".startBlock");

        // 프록시 안의 정해진 저장 위치(ERC-1967 슬롯)에서 관리자(ProxyAdmin) 주소와 현재 로직 주소를 읽는다
        ProxyAdmin admin = ProxyAdmin(address(uint160(uint256(vm.load(proxy, ERC1967Utils.ADMIN_SLOT)))));
        address oldLogic = address(uint160(uint256(vm.load(proxy, ERC1967Utils.IMPLEMENTATION_SLOT))));
        require(
            admin.owner() == msg.sender,
            unicode"이 프록시를 업그레이드할 권한이 없어요. 프록시를 배포한 지갑으로 실행하세요."
        );

        vm.startBroadcast();
        Market newLogic = new Market();
        admin.upgradeAndCall(ITransparentUpgradeableProxy(proxy), address(newLogic), "");
        vm.stopBroadcast();

        console.log("Market (proxy) :", proxy);
        console.log("old logic      :", oldLogic);
        console.log("new logic      :", address(newLogic));

        if (!vm.isContext(VmSafe.ForgeContext.ScriptBroadcast)) {
            console.log(unicode"모의 실행이라 deployments 파일은 그대로 둡니다.");
            return;
        }
        // 프록시 주소와 배포 블록은 그대로, 로직 주소만 갱신
        string memory obj = "deployments";
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeUint(obj, "startBlock", startBlock);
        vm.serializeAddress(obj, "MarketLogic", address(newLogic));
        string memory out = vm.serializeAddress(obj, "Market", proxy);
        vm.writeJson(out, path);
    }
}
