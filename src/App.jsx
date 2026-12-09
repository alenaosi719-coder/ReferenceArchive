import { Paper, Text, Title, Button } from '@mantine/core';

function App() {
  return (
    <Paper
      withBorder
      radius="md"
      p="xl"
      style={{
        maxWidth: 480,
        margin: '80px auto',
        backgroundColor: 'var(--mantine-color-surface)',
        borderColor: 'var(--mantine-color-border-default)',
      }}
    >
      <Title order={2} mb="sm">
        Reference Archive
      </Title>
      <Text c="dimmed" mb="xl">
        Визуальная библиотека для хранения и организации изображений-референсов.
      </Text>
      <Button variant="default" radius="sm">
        Проверка темы
      </Button>
    </Paper>
  );
}

export default App;
