// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {VmSafe} from "forge-std/Vm.sol";
import {TransparentUpgradeableProxy} from "@openzeppelin/contracts/proxy/transparent/TransparentUpgradeableProxy.sol";
import {Market} from "../src/Market.sol";

/// @notice Market(판매글 + 안전결제)을 "로직 + 프록시" 구조로 배포하고 deployments/<chainId>.json에 기록한다.
/// @dev 실행:
///   Anvil: forge script script/DeployMarket.s.sol --rpc-url anvil --broadcast --private-key <Anvil 0번 키>
///   마루 : forge script script/DeployMarket.s.sol --rpc-url maroo --account dev --broadcast --with-gas-price 10000gwei
///
///   선택 환경 변수
///     ARBITER=0x…          중재자 주소 (기본: 배포자)
///     CONFIRM_PERIOD=600   구매확정 기한(초) (기본: Anvil 1일, 공개 테스트넷 10분 — 시연에서 기다릴 수 있게)
///
///   왜 프록시인가? 마루의 PCL 컨트랙트 정책(예: 실명 확인 필수)은 PCL 프록시를 거친 호출에만 붙는다.
///   지금은 OpenZeppelin 프록시로 같은 구조를 만들고, 4단계에서 마루의 deployPclProxy로 바꾼다.
contract DeployMarket is Script {
    function run() external {
        require(
            msg.sender != DEFAULT_SENDER,
            unicode"--private-key 또는 --account 를 붙여 실행하세요. 지금은 Foundry 기본 계정으로 모의 실행 중입니다."
        );

        address owner = msg.sender;
        address arbiter = vm.envOr("ARBITER", msg.sender);
        uint256 defaultPeriod = block.chainid == 31337 ? 1 days : 10 minutes;
        uint64 period = uint64(vm.envOr("CONFIRM_PERIOD", defaultPeriod));
        uint256 startBlock = block.number; // 웹 화면이 이벤트 로그를 이 블록부터 찾는다

        vm.startBroadcast();
        Market logic = new Market(); // ① 로직(코드)만 있는 컨트랙트. 직접 쓰지 않는다
        // ② 프록시: 데이터는 여기 저장되고, 코드는 logic에 위임(delegatecall)한다. 만들면서 initialize도 실행
        TransparentUpgradeableProxy proxy = new TransparentUpgradeableProxy(
            address(logic), owner, abi.encodeCall(Market.initialize, (owner, arbiter, period))
        );
        vm.stopBroadcast();

        console.log("Market (proxy):", address(proxy));
        console.log("Market logic  :", address(logic));
        console.log("arbiter       :", arbiter);
        console.log("confirmPeriod :", period);

        if (!vm.isContext(VmSafe.ForgeContext.ScriptBroadcast)) {
            console.log(
                unicode"모의 실행이라 deployments 파일은 그대로 둡니다. 실제 배포는 --broadcast 를 붙이세요."
            );
            return;
        }
        string memory obj = "deployments";
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeUint(obj, "startBlock", startBlock);
        vm.serializeAddress(obj, "MarketLogic", address(logic));
        string memory json = vm.serializeAddress(obj, "Market", address(proxy));
        vm.writeJson(json, string.concat("./deployments/", vm.toString(block.chainid), ".json"));
    }
}
