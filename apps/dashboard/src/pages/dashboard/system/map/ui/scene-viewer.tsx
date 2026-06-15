import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Center,
  HStack,
  IconButton,
  Kbd,
  Stack,
  Text,
} from '@chakra-ui/react';
import { LuLocateFixed } from 'react-icons/lu';

import { Tooltip } from '@/components/ui/tooltip';
import {
  INITIAL_SHOW_ROOF_SLICE,
  INITIAL_ROOF_SLICE_HEIGHT,
} from './constants';

import { useSceneSetup } from '../hooks/use-scene-setup';
import { useFacilityLoader } from '../hooks/use-facility-loader';
import { useLayoutLoader } from '../hooks/use-layout-loader';
import { useLiveRobots } from '../hooks/use-live-robots';
import { useMqttRobots } from '../hooks/use-mqtt-robots';
import { useMockRobots } from '../hooks/use-mock-robots';
import { useDeviceState } from '../hooks/use-device-state';
import { useAssetLoader } from '../hooks/use-asset-loader';

import { SceneControlPanel } from './scene-control-panel';
import { DropPointPanel } from './drop-point-panel';
import { RobotStatusPanel } from './robot-status-panel';
import { FloorReferenceCard } from './floor-reference-card';

export function SceneViewer() {
  const containerRef = useRef<HTMLDivElement>(null);

  const [showGridAxes, setShowGridAxes] = useState(false);
  const [showDropPoint, setShowDropPoint] = useState(false);
  const [showRoofSlice, setShowRoofSlice] = useState(INITIAL_SHOW_ROOF_SLICE);
  const [roofSliceHeight, setRoofSliceHeight] = useState(
    INITIAL_ROOF_SLICE_HEIGHT,
  );
  const [showLayout, setShowLayout] = useState(true);
  const [showDevices, setShowDevices] = useState(true);
  const [showAssets, setShowAssets] = useState(true);

  const layout = useLayoutLoader('/layout.json');

  const showDropPointRef = useRef(showDropPoint);
  showDropPointRef.current = showDropPoint;

  const onTickRef = useRef<(deltaSeconds: number) => void>(() => {});

  const setupRef = useSceneSetup(containerRef, onTickRef);

  const {
    loadState,
    errorMessage,
    sceneDebug,
    dropPoint,
    setDropPoint,
    viewerControlsRef,
    resetOrbitRef,
    boundsRef,
  } = useFacilityLoader(setupRef, showDropPointRef, layout);

  // Primary: VDA5050 over MQTT WebSocket (Docker/broker mode).
  // Fallback: REST polling every 100 ms (start.sh / no broker mode).
  const mqttRobots = useMqttRobots();
  const restRobots = useMockRobots();
  const mobileRobots = mqttRobots.size > 0 ? mqttRobots : restRobots;
  const { robotStatuses } = useLiveRobots(
    setupRef,
    boundsRef,
    onTickRef,
    loadState,
    mobileRobots,
  );

  const { updateDevice: _updateDevice, setDevicesVisible } = useDeviceState(
    setupRef,
    boundsRef,
    layout,
    loadState,
  );
  const { setAssetsVisible } = useAssetLoader(
    setupRef,
    boundsRef,
    layout,
    loadState,
  );

  // Bridge effects: React UI state → Three.js viewer controls
  useEffect(() => {
    viewerControlsRef.current?.setShowGridAxes(showGridAxes);
  }, [showGridAxes, sceneDebug, viewerControlsRef]);

  useEffect(() => {
    viewerControlsRef.current?.setDropPointEnabled(showDropPoint);
  }, [showDropPoint, loadState, viewerControlsRef]);

  useEffect(() => {
    viewerControlsRef.current?.setDropPointPosition(dropPoint);
  }, [dropPoint, loadState, viewerControlsRef]);

  useEffect(() => {
    viewerControlsRef.current?.setRoofSliceEnabled(showRoofSlice);
  }, [showRoofSlice, loadState, viewerControlsRef]);

  useEffect(() => {
    viewerControlsRef.current?.setRoofSliceHeight(roofSliceHeight);
  }, [roofSliceHeight, loadState, viewerControlsRef]);

  useEffect(() => {
    viewerControlsRef.current?.setLayoutVisible(showLayout);
  }, [showLayout, loadState, viewerControlsRef]);

  useEffect(() => {
    setDevicesVisible(showDevices);
  }, [showDevices, loadState, setDevicesVisible]);

  useEffect(() => {
    setAssetsVisible(showAssets);
  }, [showAssets, loadState, setAssetsVisible]);

  return (
    <Box
      ref={containerRef}
      position="relative"
      w="100%"
      h={{ base: '400px', md: '600px', xl: '70vh' }}
      bg="white"
      borderWidth="1px"
      borderColor="border.subtle"
      rounded="lg"
      overflow="hidden"
    >
      {loadState === 'error' && (
        <Center position="absolute" inset={0} zIndex={1} bg="white" px={6}>
          <Text color="fg.error" textAlign="center">
            {errorMessage ?? 'Failed to load floor plan'}
          </Text>
        </Center>
      )}

      <Stack
        position="absolute"
        top={3}
        left={3}
        zIndex={2}
        gap={2}
        align="flex-start"
        pointerEvents="none"
        maxW={{ base: 'calc(100% - 160px)', md: '280px' }}
      >
        <SceneControlPanel
          loadState={loadState}
          showGridAxes={showGridAxes}
          onShowGridAxesChange={setShowGridAxes}
          showDropPoint={showDropPoint}
          onShowDropPointChange={setShowDropPoint}
          showRoofSlice={showRoofSlice}
          onShowRoofSliceChange={setShowRoofSlice}
          roofSliceHeight={roofSliceHeight}
          onRoofSliceHeightChange={setRoofSliceHeight}
          showLayout={showLayout}
          onShowLayoutChange={setShowLayout}
          showDevices={showDevices}
          onShowDevicesChange={setShowDevices}
          showAssets={showAssets}
          onShowAssetsChange={setShowAssets}
        />

        {showDropPoint && (
          <DropPointPanel
            dropPoint={dropPoint}
            setDropPoint={setDropPoint}
            sceneDebug={sceneDebug}
          />
        )}

        {showGridAxes && sceneDebug && (
          <FloorReferenceCard sceneDebug={sceneDebug} />
        )}
      </Stack>

      <RobotStatusPanel robots={robotStatuses} />

      <HStack
        position="absolute"
        bottom={3}
        left={3}
        zIndex={2}
        gap={2}
        align="center"
        pointerEvents="none"
      >
        <Tooltip content="Reset orbit origin" showArrow>
          <IconButton
            aria-label="Reset orbit origin"
            size="sm"
            variant="surface"
            colorPalette="gray"
            pointerEvents="auto"
            disabled={loadState !== 'ready'}
            onClick={() => resetOrbitRef.current?.()}
            css={{ _icon: { width: '18px', height: '18px' } }}
          >
            <LuLocateFixed />
          </IconButton>
        </Tooltip>

        <Box
          px={2.5}
          py={1.5}
          rounded="md"
          bg="bg/80"
          borderWidth="1px"
          borderColor="border.subtle"
          backdropFilter="blur(4px)"
        >
          <Text fontSize="xs" color="fg.muted">
            Hold <Kbd size="sm">Shift</Kbd> to pan
          </Text>
        </Box>
      </HStack>
    </Box>
  );
}

export default SceneViewer;
