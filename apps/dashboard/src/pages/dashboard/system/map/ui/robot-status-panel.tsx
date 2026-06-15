import { Box, Card, HStack, Stack, Text } from '@chakra-ui/react';

import type { RobotStatus } from '../three/types';
import { formatCoord } from './format';

type RobotStatusPanelProps = {
  robots: RobotStatus[];
};

function getStatusColor(status: RobotStatus['status']) {
  if (status === 'moving') return 'blue.500';
  if (status === 'disabled') return 'fg.error';
  return 'fg.muted';
}

export function RobotStatusPanel({ robots }: RobotStatusPanelProps) {
  return (
    <Card.Root
      size="sm"
      variant="outline"
      position="absolute"
      top="96px"
      right={3}
      zIndex={2}
      bg="bg/90"
      backdropFilter="blur(4px)"
      pointerEvents="auto"
      minW="240px"
      maxW="300px"
      maxH="calc(100% - 112px)"
      overflowY="auto"
    >
      <Card.Body gap={2.5} py={3}>
        <HStack justify="space-between" align="center">
          <Text fontSize="sm" fontWeight="semibold">
            Robots
          </Text>

          <Text fontSize="xs" color="fg.muted">
            {robots.length} total
          </Text>
        </HStack>

        {robots.length === 0 ? (
          <Text fontSize="xs" color="fg.muted" lineHeight="short">
            No robots connected. Waiting for VDA5050 state messages.
          </Text>
        ) : (
          <Stack gap={2}>
            {robots.map((robot) => (
              <Box
                key={robot.id}
                px={2}
                py={1.5}
                rounded="md"
                bg="bg.subtle"
                borderWidth="1px"
                borderColor="border.subtle"
              >
                <HStack justify="space-between" align="start" gap={3}>
                  <Box>
                    <Text fontSize="xs" fontWeight="semibold">
                      {robot.name}
                    </Text>

                    <Text fontSize="xs" color="fg.muted" fontFamily="mono">
                      {robot.id}
                    </Text>
                  </Box>

                  <Text
                    fontSize="xs"
                    fontWeight="semibold"
                    textTransform="uppercase"
                    color={getStatusColor(robot.status)}
                  >
                    {robot.status}
                  </Text>
                </HStack>

                <Text mt={1} fontSize="xs" color="fg.muted" fontFamily="mono">
                  x {formatCoord(robot.position.x)} · y{' '}
                  {formatCoord(robot.position.y)} · z{' '}
                  {formatCoord(robot.position.z)}
                </Text>
              </Box>
            ))}
          </Stack>
        )}
      </Card.Body>
    </Card.Root>
  );
}
