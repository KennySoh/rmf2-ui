import { Card, Stack, Text } from '@chakra-ui/react';

import type { SceneDebugInfo } from './types';
import { formatCoord } from './format';

export function FloorReferenceCard({
  sceneDebug,
}: {
  sceneDebug: SceneDebugInfo;
}) {
  return (
    <Card.Root
      size="sm"
      variant="outline"
      bg="bg/90"
      backdropFilter="blur(4px)"
      pointerEvents="auto"
      w="full"
    >
      <Card.Body gap={2} py={3}>
        <Text fontSize="sm" fontWeight="semibold">
          Floor reference
        </Text>

        <Text fontSize="sm" color="fg.muted">
          Floor Z height:{' '}
          <Text as="span" fontFamily="mono" color="fg">
            {formatCoord(sceneDebug.floorZ)}
          </Text>
        </Text>

        <Text fontSize="xs" color="fg.muted" lineHeight="short">
          Red = +X, green = +Y, blue = +Z. Read vertex positions from the grid;
          bounds min Z is the floor level.
        </Text>

        <Stack gap={0.5} fontFamily="mono" fontSize="xs" color="fg.muted">
          <Text>
            min ({formatCoord(sceneDebug.min.x)},{' '}
            {formatCoord(sceneDebug.min.y)}, {formatCoord(sceneDebug.min.z)})
          </Text>
          <Text>
            max ({formatCoord(sceneDebug.max.x)},{' '}
            {formatCoord(sceneDebug.max.y)}, {formatCoord(sceneDebug.max.z)})
          </Text>
        </Stack>
      </Card.Body>
    </Card.Root>
  );
}
