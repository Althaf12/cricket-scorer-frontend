// src/components/Form.tsx
import React from 'react';
import { Box, Typography, TextField, Button, Grid } from '@mui/material';

interface FormProps {
  title: string;
  description: string;
  children: React.ReactNode;
  onSubmit: (data: Record<string, any>) => void;
  isLoading: boolean;
}

const Form: React.FC<FormProps> = ({ title, description, children, onSubmit, isLoading }) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, form state would be managed here and passed to onSubmit
    // For now, we assume the form handles state and calls onSubmit with collected data
    onSubmit({}); // Placeholder submission
  };

  return (
    <Box sx={{ p: 3, border: '1px solid #ccc', borderRadius: 2, mb: 3 }}>
      <Typography variant="h5">{title}</Typography>
      <Typography variant="body2" color="text.secondary">{description}</Typography>
      <form onSubmit={handleSubmit}>
        <Grid container spacing={2} sx={{ mt: 2 }}>
          {children}
          <Grid item xs={12} sx={{ mt: 2 }}>
            <Button type="submit" variant="contained" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save'}
            </Button>
          </Grid>
        </Grid>
      </form>
    </Box>
  );
};

export { Form };
export default Form;