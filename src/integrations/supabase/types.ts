export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      account_access: {
        Row: {
          account_id: string
          created_at: string
          granted_at: string
          granted_by: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          user_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_access_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      accounts: {
        Row: {
          address: string | null
          code: string
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          code: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          changes_summary: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          changes_summary?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          changes_summary?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      booking_confirmations: {
        Row: {
          appointment_id: string | null
          attention_email: string | null
          attention_name: string
          booking_reference: string
          candidate_quantity: number
          company_name: string
          created_at: string
          created_by: string | null
          examiner_emails: string[]
          examiners: string[]
          id: string
          location_label: string | null
          outlook_event_id: string | null
          outlook_synced_at: string | null
          polygraph_types: string[]
          scheduled_date: string
          scheduled_time: string
          sent_at: string | null
          sent_to: string[]
          service_required: string
          special_notes: string | null
          status: string
          updated_at: string
          venue_id: string | null
          vetting_types: string[]
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          attention_email?: string | null
          attention_name: string
          booking_reference: string
          candidate_quantity?: number
          company_name: string
          created_at?: string
          created_by?: string | null
          examiner_emails?: string[]
          examiners?: string[]
          id?: string
          location_label?: string | null
          outlook_event_id?: string | null
          outlook_synced_at?: string | null
          polygraph_types?: string[]
          scheduled_date: string
          scheduled_time: string
          sent_at?: string | null
          sent_to?: string[]
          service_required: string
          special_notes?: string | null
          status?: string
          updated_at?: string
          venue_id?: string | null
          vetting_types?: string[]
        }
        Update: {
          appointment_id?: string | null
          attention_email?: string | null
          attention_name?: string
          booking_reference?: string
          candidate_quantity?: number
          company_name?: string
          created_at?: string
          created_by?: string | null
          examiner_emails?: string[]
          examiners?: string[]
          id?: string
          location_label?: string | null
          outlook_event_id?: string | null
          outlook_synced_at?: string | null
          polygraph_types?: string[]
          scheduled_date?: string
          scheduled_time?: string
          sent_at?: string | null
          sent_to?: string[]
          service_required?: string
          special_notes?: string | null
          status?: string
          updated_at?: string
          venue_id?: string | null
          vetting_types?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "booking_confirmations_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "polygraph_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_list_options: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          is_active: boolean
          label: string
          list_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          label: string
          list_type: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          label?: string
          list_type?: string
        }
        Relationships: []
      }
      candex_ai_usage: {
        Row: {
          application_id: string | null
          created_at: string
          function_name: string
          id: string
          input_tokens: number
          metadata: Json | null
          model: string
          output_tokens: number
          usd_cost: number
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          created_at?: string
          function_name: string
          id?: string
          input_tokens?: number
          metadata?: Json | null
          model: string
          output_tokens?: number
          usd_cost?: number
        }
        Update: {
          application_id?: string | null
          created_at?: string
          function_name?: string
          id?: string
          input_tokens?: number
          metadata?: Json | null
          model?: string
          output_tokens?: number
          usd_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "candex_ai_usage_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "candex_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_applications: {
        Row: {
          answers: Json | null
          candidate_email: string | null
          candidate_id_number: string | null
          candidate_name: string
          candidate_phone: string | null
          client_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          deleted_by_name: string | null
          id: string
          invitation_id: string | null
          risk_level: string | null
          risk_score: number | null
          status: string
          submitted_at: string | null
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          candidate_email?: string | null
          candidate_id_number?: string | null
          candidate_name: string
          candidate_phone?: string | null
          client_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          id?: string
          invitation_id?: string | null
          risk_level?: string | null
          risk_score?: number | null
          status?: string
          submitted_at?: string | null
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          answers?: Json | null
          candidate_email?: string | null
          candidate_id_number?: string | null
          candidate_name?: string
          candidate_phone?: string | null
          client_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          id?: string
          invitation_id?: string | null
          risk_level?: string | null
          risk_score?: number | null
          status?: string
          submitted_at?: string | null
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candex_applications_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "candex_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_applications_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "candex_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_applications_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "candex_questionnaire_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_clients: {
        Row: {
          account_id: string | null
          company_name: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          company_name?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candex_clients_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_clients_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "candex_questionnaire_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_invitations: {
        Row: {
          candidate_email: string | null
          candidate_id_number: string | null
          candidate_name: string
          candidate_phone: string | null
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          sent_at: string | null
          status: string
          template_id: string | null
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_email?: string | null
          candidate_id_number?: string | null
          candidate_name: string
          candidate_phone?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          sent_at?: string | null
          status?: string
          template_id?: string | null
          token?: string
          updated_at?: string
        }
        Update: {
          candidate_email?: string | null
          candidate_id_number?: string | null
          candidate_name?: string
          candidate_phone?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          sent_at?: string | null
          status?: string
          template_id?: string | null
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candex_invitations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "candex_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_invitations_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "candex_questionnaire_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_questionnaire_templates: {
        Row: {
          brief_video_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          intro_video_url: string | null
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief_video_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          intro_video_url?: string | null
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          brief_video_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          intro_video_url?: string | null
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      candex_risk_request_candidates: {
        Row: {
          application_id: string
          check_results: NonNullable<Json>
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          deleted_by_name: string | null
          id: string
          id_verified: boolean | null
          request_id: string
          risk_assessment_result: string | null
          risk_assessment_url: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          check_results?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          id?: string
          id_verified?: boolean | null
          request_id: string
          risk_assessment_result?: string | null
          risk_assessment_url?: string | null
        }
        Update: {
          application_id?: string
          check_results?: NonNullable<Json>
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          id?: string
          id_verified?: boolean | null
          request_id?: string
          risk_assessment_result?: string | null
          risk_assessment_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candex_risk_request_candidates_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "candex_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_risk_request_candidates_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "candex_risk_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_risk_requests: {
        Row: {
          account_id: string | null
          client_id: string
          created_at: string
          id: string
          notes: string | null
          requested_by: string
          requested_checks: NonNullable<Json>
          requested_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          client_id: string
          created_at?: string
          id?: string
          notes?: string | null
          requested_by: string
          requested_checks?: NonNullable<Json>
          requested_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          client_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          requested_by?: string
          requested_checks?: NonNullable<Json>
          requested_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candex_risk_requests_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candex_risk_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "candex_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_section_tables: {
        Row: {
          column_headers: NonNullable<Json>
          column_widths: Json | null
          created_at: string
          id: string
          is_repeatable: boolean
          row_input_types: Json | null
          row_labels: NonNullable<Json>
          row_video_urls: Json | null
          section_id: string
          sort_order: number
          table_title: string
          video_url: string | null
          visible_if: Json | null
        }
        ComputedFields: never
        Insert: {
          column_headers?: NonNullable<Json>
          column_widths?: Json | null
          created_at?: string
          id?: string
          is_repeatable?: boolean
          row_input_types?: Json | null
          row_labels?: NonNullable<Json>
          row_video_urls?: Json | null
          section_id: string
          sort_order?: number
          table_title: string
          video_url?: string | null
          visible_if?: Json | null
        }
        Update: {
          column_headers?: NonNullable<Json>
          column_widths?: Json | null
          created_at?: string
          id?: string
          is_repeatable?: boolean
          row_input_types?: Json | null
          row_labels?: NonNullable<Json>
          row_video_urls?: Json | null
          section_id?: string
          sort_order?: number
          table_title?: string
          video_url?: string | null
          visible_if?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "candex_section_tables_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "candex_template_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_template_questions: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          options: Json | null
          prefill_target: Json | null
          prefill_target_question_id: string | null
          question_text: string
          question_type: string
          section_id: string
          sort_order: number
          visible_if: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          options?: Json | null
          prefill_target?: Json | null
          prefill_target_question_id?: string | null
          question_text: string
          question_type?: string
          section_id: string
          sort_order?: number
          visible_if?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          options?: Json | null
          prefill_target?: Json | null
          prefill_target_question_id?: string | null
          question_text?: string
          question_type?: string
          section_id?: string
          sort_order?: number
          visible_if?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "candex_template_questions_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "candex_template_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      candex_template_sections: {
        Row: {
          created_at: string
          id: string
          is_pre_screening: boolean
          sort_order: number
          template_id: string
          title: string
          video_url: string | null
          visible_if: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_pre_screening?: boolean
          sort_order?: number
          template_id: string
          title: string
          video_url?: string | null
          visible_if?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          is_pre_screening?: boolean
          sort_order?: number
          template_id?: string
          title?: string
          video_url?: string | null
          visible_if?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "candex_template_sections_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "candex_questionnaire_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      client_compliance_access_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          registration_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          registration_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_compliance_access_log_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "client_profile_compliance"
            referencedColumns: ["id"]
          },
        ]
      }
      client_facing_audit_log: {
        Row: {
          created_at: string
          detail: string | null
          event_type: string
          id: string
          metadata: NonNullable<Json>
          user_email: string | null
          user_id: string
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          user_email?: string | null
          user_id: string
          user_name?: string | null
        }
        Update: {
          created_at?: string
          detail?: string | null
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          user_email?: string | null
          user_id?: string
          user_name?: string | null
        }
        Relationships: []
      }
      client_profile_compliance: {
        Row: {
          company: string
          created_at: string
          document_hash: string
          document_text: string
          document_version: string
          email: string
          evidence: NonNullable<Json>
          first_name: string
          id: string
          id_hash: string
          id_path: string
          identity_number: string
          pdf_hash: string | null
          pdf_path: string
          phone: string
          position: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          signature_hash: string
          signature_path: string
          signed_at: string
          status: string
          surname: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          document_hash: string
          document_text: string
          document_version: string
          email: string
          evidence?: NonNullable<Json>
          first_name: string
          id?: string
          id_hash: string
          id_path: string
          identity_number: string
          pdf_hash?: string | null
          pdf_path: string
          phone: string
          position: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signature_hash: string
          signature_path: string
          signed_at?: string
          status?: string
          surname: string
          user_id: string
        }
        Update: {
          company?: string
          created_at?: string
          document_hash?: string
          document_text?: string
          document_version?: string
          email?: string
          evidence?: NonNullable<Json>
          first_name?: string
          id?: string
          id_hash?: string
          id_path?: string
          identity_number?: string
          pdf_hash?: string | null
          pdf_path?: string
          phone?: string
          position?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          signature_hash?: string
          signature_path?: string
          signed_at?: string
          status?: string
          surname?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_profile_compliance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      examiner_report_batches: {
        Row: {
          appointment_date: string
          client_name: string
          created_at: string
          device_id: string | null
          examiner_user_id: string
          id: string
          mode: string
          released_at: string | null
          status: string
          test_type: string
          updated_at: string
          venue_label: string
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          client_name: string
          created_at?: string
          device_id?: string | null
          examiner_user_id: string
          id?: string
          mode?: string
          released_at?: string | null
          status?: string
          test_type: string
          updated_at?: string
          venue_label: string
        }
        Update: {
          appointment_date?: string
          client_name?: string
          created_at?: string
          device_id?: string | null
          examiner_user_id?: string
          id?: string
          mode?: string
          released_at?: string | null
          status?: string
          test_type?: string
          updated_at?: string
          venue_label?: string
        }
        Relationships: []
      }
      examiner_report_drafts: {
        Row: {
          answers: NonNullable<Json>
          appointment_id: string | null
          batch_id: string | null
          candidate_first_name: string
          candidate_id_number: string | null
          candidate_surname: string
          captured_at: string | null
          created_at: string
          device_id: string | null
          ess_report_path: string | null
          examiner_notes: string | null
          examiner_user_id: string
          id: string
          is_walk_in: boolean
          linked_application_id: string | null
          linked_risk_candidate_id: string | null
          overall_result: string | null
          pf_folder_path: string | null
          published_at: string | null
          recording_paths: string[]
          status: string
          test_type: string
          updated_at: string
          uploaded_at: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          appointment_id?: string | null
          batch_id?: string | null
          candidate_first_name: string
          candidate_id_number?: string | null
          candidate_surname: string
          captured_at?: string | null
          created_at?: string
          device_id?: string | null
          ess_report_path?: string | null
          examiner_notes?: string | null
          examiner_user_id: string
          id?: string
          is_walk_in?: boolean
          linked_application_id?: string | null
          linked_risk_candidate_id?: string | null
          overall_result?: string | null
          pf_folder_path?: string | null
          published_at?: string | null
          recording_paths?: string[]
          status?: string
          test_type: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          appointment_id?: string | null
          batch_id?: string | null
          candidate_first_name?: string
          candidate_id_number?: string | null
          candidate_surname?: string
          captured_at?: string | null
          created_at?: string
          device_id?: string | null
          ess_report_path?: string | null
          examiner_notes?: string | null
          examiner_user_id?: string
          id?: string
          is_walk_in?: boolean
          linked_application_id?: string | null
          linked_risk_candidate_id?: string | null
          overall_result?: string | null
          pf_folder_path?: string | null
          published_at?: string | null
          recording_paths?: string[]
          status?: string
          test_type?: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "examiner_report_drafts_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "polygraph_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "examiner_report_drafts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "examiner_report_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "examiner_report_drafts_linked_application_id_fkey"
            columns: ["linked_application_id"]
            isOneToOne: false
            referencedRelation: "candex_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "examiner_report_drafts_linked_risk_candidate_id_fkey"
            columns: ["linked_risk_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      examiner_training_resources: {
        Row: {
          category: string
          created_at: string
          description: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          is_shared: boolean
          mime_type: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string
          file_name: string
          file_path: string
          file_size?: number
          id?: string
          is_shared?: boolean
          mime_type?: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          is_shared?: boolean
          mime_type?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      examiners: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          accommodation_amount: number | null
          created_at: string
          discount_amount: number
          extracted_data: Json | null
          id: string
          invoice_date: string
          invoice_number: string
          invoice_url: string | null
          other_amount: number | null
          polygraph_amount: number | null
          risk_assessment_amount: number | null
          store_id: string
          subtotal: number
          tolls_amount: number | null
          total_amount: number
          travel_amount: number | null
          updated_at: string
          vat_amount: number
        }
        ComputedFields: never
        Insert: {
          accommodation_amount?: number | null
          created_at?: string
          discount_amount?: number
          extracted_data?: Json | null
          id?: string
          invoice_date: string
          invoice_number: string
          invoice_url?: string | null
          other_amount?: number | null
          polygraph_amount?: number | null
          risk_assessment_amount?: number | null
          store_id: string
          subtotal?: number
          tolls_amount?: number | null
          total_amount?: number
          travel_amount?: number | null
          updated_at?: string
          vat_amount?: number
        }
        Update: {
          accommodation_amount?: number | null
          created_at?: string
          discount_amount?: number
          extracted_data?: Json | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          invoice_url?: string | null
          other_amount?: number | null
          polygraph_amount?: number | null
          risk_assessment_amount?: number | null
          store_id?: string
          subtotal?: number
          tolls_amount?: number | null
          total_amount?: number
          travel_amount?: number | null
          updated_at?: string
          vat_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_access_log: {
        Row: {
          action: string
          candidate_id: string | null
          created_at: string
          detail: string | null
          id: string
          submission_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          candidate_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          submission_id?: string | null
          user_id?: string
        }
        Update: {
          action?: string
          candidate_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          submission_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_access_log_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_access_log_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_candidates: {
        Row: {
          created_at: string
          credit_notes: string | null
          credit_result: string | null
          criminal_notes: string | null
          criminal_result: string | null
          date_of_birth: string | null
          drivers_license_notes: string | null
          drivers_license_result: string | null
          first_name: string
          gender: string | null
          id: string
          id_number: string
          id_verification_data: Json | null
          id_verification_notes: string | null
          id_verification_result: string | null
          invoice_batch_id: string | null
          is_ptvs_discount: boolean
          is_tldv_internal: boolean
          outcome_extracted_at: string | null
          outcome_extracted_by: string | null
          outcome_extracted_by_name: string | null
          outcome_extracted_source: string | null
          override_client_id: string | null
          passport_number: string | null
          pdp_notes: string | null
          pdp_result: string | null
          ptvs_invoice_batch_id: string | null
          qualification_notes: string | null
          qualification_result: string | null
          report_matched_at: string | null
          report_matched_file: string | null
          risk_assessment_notes: string | null
          risk_assessment_result: string | null
          sort_order: number
          submission_id: string
          superseded_by_candidate_id: string | null
          superseded_note: string | null
          surname: string
          tfs_list_id: string | null
          tfs_list_version: string | null
          tfs_match_basis: string | null
          tfs_notes: string | null
          tfs_result: string | null
          tfs_screened_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_notes?: string | null
          credit_result?: string | null
          criminal_notes?: string | null
          criminal_result?: string | null
          date_of_birth?: string | null
          drivers_license_notes?: string | null
          drivers_license_result?: string | null
          first_name: string
          gender?: string | null
          id?: string
          id_number: string
          id_verification_data?: Json | null
          id_verification_notes?: string | null
          id_verification_result?: string | null
          invoice_batch_id?: string | null
          is_ptvs_discount?: boolean
          is_tldv_internal?: boolean
          outcome_extracted_at?: string | null
          outcome_extracted_by?: string | null
          outcome_extracted_by_name?: string | null
          outcome_extracted_source?: string | null
          override_client_id?: string | null
          passport_number?: string | null
          pdp_notes?: string | null
          pdp_result?: string | null
          ptvs_invoice_batch_id?: string | null
          qualification_notes?: string | null
          qualification_result?: string | null
          report_matched_at?: string | null
          report_matched_file?: string | null
          risk_assessment_notes?: string | null
          risk_assessment_result?: string | null
          sort_order?: number
          submission_id: string
          superseded_by_candidate_id?: string | null
          superseded_note?: string | null
          surname: string
          tfs_list_id?: string | null
          tfs_list_version?: string | null
          tfs_match_basis?: string | null
          tfs_notes?: string | null
          tfs_result?: string | null
          tfs_screened_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          credit_notes?: string | null
          credit_result?: string | null
          criminal_notes?: string | null
          criminal_result?: string | null
          date_of_birth?: string | null
          drivers_license_notes?: string | null
          drivers_license_result?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          id_number?: string
          id_verification_data?: Json | null
          id_verification_notes?: string | null
          id_verification_result?: string | null
          invoice_batch_id?: string | null
          is_ptvs_discount?: boolean
          is_tldv_internal?: boolean
          outcome_extracted_at?: string | null
          outcome_extracted_by?: string | null
          outcome_extracted_by_name?: string | null
          outcome_extracted_source?: string | null
          override_client_id?: string | null
          passport_number?: string | null
          pdp_notes?: string | null
          pdp_result?: string | null
          ptvs_invoice_batch_id?: string | null
          qualification_notes?: string | null
          qualification_result?: string | null
          report_matched_at?: string | null
          report_matched_file?: string | null
          risk_assessment_notes?: string | null
          risk_assessment_result?: string | null
          sort_order?: number
          submission_id?: string
          superseded_by_candidate_id?: string | null
          superseded_note?: string | null
          surname?: string
          tfs_list_id?: string | null
          tfs_list_version?: string | null
          tfs_match_basis?: string | null
          tfs_notes?: string | null
          tfs_result?: string | null
          tfs_screened_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_candidates_invoice_batch_id_fkey"
            columns: ["invoice_batch_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_invoice_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_candidates_override_client_id_fkey"
            columns: ["override_client_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_candidates_ptvs_invoice_batch_id_fkey"
            columns: ["ptvs_invoice_batch_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_invoice_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_candidates_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_candidates_superseded_by_candidate_id_fkey"
            columns: ["superseded_by_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_candidates_tfs_list_id_fkey"
            columns: ["tfs_list_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_sanctions_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_clients: {
        Row: {
          address: string | null
          cc_emails: string | null
          client_name: string
          contact_person: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          is_regular: boolean
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          cc_emails?: string | null
          client_name: string
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          is_regular?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          cc_emails?: string | null
          client_name?: string
          contact_person?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          is_regular?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      manual_risk_contacts: {
        Row: {
          client_id: string
          created_at: string
          email: string
          id: string
          is_default: boolean
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          email: string
          id?: string
          is_default?: boolean
          name?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          email?: string
          id?: string
          is_default?: boolean
          name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_intake_candidates: {
        Row: {
          created_at: string
          date_of_birth: string | null
          first_name: string
          gender: string | null
          id: string
          id_number: string
          intake_id: string
          sort_order: number
          surname: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_of_birth?: string | null
          first_name: string
          gender?: string | null
          id?: string
          id_number: string
          intake_id: string
          sort_order?: number
          surname: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string | null
          first_name?: string
          gender?: string | null
          id?: string
          id_number?: string
          intake_id?: string
          sort_order?: number
          surname?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_intake_candidates_intake_id_fkey"
            columns: ["intake_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_intakes"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_intakes: {
        Row: {
          candidate_sheet: Json | null
          client_id: string | null
          consent_confirmed_at: string
          consent_method: string
          created_at: string
          id: string
          indemnity_files: Json | null
          notes: string | null
          order_number: string
          processed_at: string | null
          processed_submission_id: string | null
          source: string
          status: string
          submission_type: string
          submitter_email: string
          submitter_name: string
          submitter_phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_sheet?: Json | null
          client_id?: string | null
          consent_confirmed_at?: string
          consent_method?: string
          created_at?: string
          id?: string
          indemnity_files?: Json | null
          notes?: string | null
          order_number: string
          processed_at?: string | null
          processed_submission_id?: string | null
          source?: string
          status?: string
          submission_type?: string
          submitter_email: string
          submitter_name: string
          submitter_phone?: string | null
          updated_at?: string
        }
        Update: {
          candidate_sheet?: Json | null
          client_id?: string | null
          consent_confirmed_at?: string
          consent_method?: string
          created_at?: string
          id?: string
          indemnity_files?: Json | null
          notes?: string | null
          order_number?: string
          processed_at?: string | null
          processed_submission_id?: string | null
          source?: string
          status?: string
          submission_type?: string
          submitter_email?: string
          submitter_name?: string
          submitter_phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_intakes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_invoice_batches: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_date: string
          invoice_file_name: string | null
          invoice_file_path: string | null
          invoice_number: string
          invoice_onedrive_item_id: string | null
          invoice_onedrive_path: string | null
          invoice_onedrive_web_url: string | null
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_file_name?: string | null
          invoice_file_path?: string | null
          invoice_number: string
          invoice_onedrive_item_id?: string | null
          invoice_onedrive_path?: string | null
          invoice_onedrive_web_url?: string | null
          notes?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_date?: string
          invoice_file_name?: string | null
          invoice_file_path?: string | null
          invoice_number?: string
          invoice_onedrive_item_id?: string | null
          invoice_onedrive_path?: string | null
          invoice_onedrive_web_url?: string | null
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_invoice_batches_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_pricing: {
        Row: {
          client_price: number
          created_at: string
          id: string
          item_key: string
          label: string
          supplier_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_price?: number
          created_at?: string
          id?: string
          item_key: string
          label: string
          supplier_cost?: number
          updated_at?: string
        }
        Update: {
          client_price?: number
          created_at?: string
          id?: string
          item_key?: string
          label?: string
          supplier_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      manual_risk_report_unmatched_names: {
        Row: {
          created_at: string
          first_names: string | null
          full_name: string
          id: string
          id_prefix: string | null
          linked_submission_id: string | null
          notes: string | null
          raw: Json | null
          report_date: string | null
          report_file_name: string
          resolved_at: string | null
          resolved_by: string | null
          resolved_by_name: string | null
          resolved_candidate_id: string | null
          status: string
          store_label: string | null
          surname: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_names?: string | null
          full_name: string
          id?: string
          id_prefix?: string | null
          linked_submission_id?: string | null
          notes?: string | null
          raw?: Json | null
          report_date?: string | null
          report_file_name: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_by_name?: string | null
          resolved_candidate_id?: string | null
          status?: string
          store_label?: string | null
          surname?: string | null
        }
        Update: {
          created_at?: string
          first_names?: string | null
          full_name?: string
          id?: string
          id_prefix?: string | null
          linked_submission_id?: string | null
          notes?: string | null
          raw?: Json | null
          report_date?: string | null
          report_file_name?: string
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_by_name?: string | null
          resolved_candidate_id?: string | null
          status?: string
          store_label?: string | null
          surname?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_report_unmatched_names_linked_submission_id_fkey"
            columns: ["linked_submission_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_report_unmatched_names_resolved_candidate_id_fkey"
            columns: ["resolved_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_sanctions_entries: {
        Row: {
          aliases: string | null
          created_at: string
          date_of_birth: string | null
          documents: string | null
          entry_type: string
          full_name: string
          id: string
          list_id: string
          listed_on: string | null
          nationality: string | null
          normalized_name: string
          raw: Json | null
          reference_number: string | null
        }
        ComputedFields: never
        Insert: {
          aliases?: string | null
          created_at?: string
          date_of_birth?: string | null
          documents?: string | null
          entry_type?: string
          full_name: string
          id?: string
          list_id: string
          listed_on?: string | null
          nationality?: string | null
          normalized_name: string
          raw?: Json | null
          reference_number?: string | null
        }
        Update: {
          aliases?: string | null
          created_at?: string
          date_of_birth?: string | null
          documents?: string | null
          entry_type?: string
          full_name?: string
          id?: string
          list_id?: string
          listed_on?: string | null
          nationality?: string | null
          normalized_name?: string
          raw?: Json | null
          reference_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_sanctions_entries_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_sanctions_lists"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_sanctions_lists: {
        Row: {
          created_at: string
          entity_count: number
          file_name: string | null
          id: string
          individual_count: number
          is_current: boolean
          list_name: string
          notes: string | null
          source: string
          uploaded_by: string | null
          uploaded_by_name: string | null
          version_label: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_count?: number
          file_name?: string | null
          id?: string
          individual_count?: number
          is_current?: boolean
          list_name: string
          notes?: string | null
          source?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
          version_label?: string | null
        }
        Update: {
          created_at?: string
          entity_count?: number
          file_name?: string | null
          id?: string
          individual_count?: number
          is_current?: boolean
          list_name?: string
          notes?: string | null
          source?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
          version_label?: string | null
        }
        Relationships: []
      }
      manual_risk_sanctions_matches: {
        Row: {
          candidate_id: string | null
          candidate_id_number: string | null
          candidate_name: string | null
          created_at: string
          entry_id: string | null
          id: string
          list_id: string
          list_version: string | null
          match_reason: string | null
          matched_name: string | null
          matched_via: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewed_by_name: string | null
          score: number | null
          status: string
          submission_id: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          candidate_id_number?: string | null
          candidate_name?: string | null
          created_at?: string
          entry_id?: string | null
          id?: string
          list_id: string
          list_version?: string | null
          match_reason?: string | null
          matched_name?: string | null
          matched_via?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewed_by_name?: string | null
          score?: number | null
          status?: string
          submission_id?: string | null
        }
        Update: {
          candidate_id?: string | null
          candidate_id_number?: string | null
          candidate_name?: string | null
          created_at?: string
          entry_id?: string | null
          id?: string
          list_id?: string
          list_version?: string | null
          match_reason?: string | null
          matched_name?: string | null
          matched_via?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewed_by_name?: string | null
          score?: number | null
          status?: string
          submission_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_sanctions_matches_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_sanctions_matches_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_sanctions_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_sanctions_matches_list_id_fkey"
            columns: ["list_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_sanctions_lists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_sanctions_matches_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_settings: {
        Row: {
          created_at: string
          id: string
          singleton: boolean
          terms_and_conditions: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          singleton?: boolean
          terms_and_conditions?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          singleton?: boolean
          terms_and_conditions?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      manual_risk_submissions: {
        Row: {
          archive_batch_label: string | null
          archive_report_files: NonNullable<Json>
          archive_report_name: string | null
          archive_report_path: string | null
          client_id: string | null
          compliance_flag: string | null
          compliance_flag_at: string | null
          compliance_reviewed_at: string | null
          compliance_reviewed_by: string | null
          consent_method: string
          created_at: string
          created_by: string | null
          id: string
          indemnity_files: NonNullable<Json>
          invoice_file_path: string | null
          invoice_number: string | null
          invoiced_at: string | null
          is_archive: boolean
          notes: string | null
          order_number: string
          recipients: NonNullable<Json>
          report_onedrive_item_id: string | null
          report_onedrive_path: string | null
          report_onedrive_web_url: string | null
          report_shared_onedrive_item_id: string | null
          report_shared_onedrive_path: string | null
          report_shared_onedrive_web_url: string | null
          requested_checks: string[]
          sent_at: string | null
          sent_to_supplier_at: string | null
          status: string
          submission_type: string
          supplier_report_files: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archive_batch_label?: string | null
          archive_report_files?: NonNullable<Json>
          archive_report_name?: string | null
          archive_report_path?: string | null
          client_id?: string | null
          compliance_flag?: string | null
          compliance_flag_at?: string | null
          compliance_reviewed_at?: string | null
          compliance_reviewed_by?: string | null
          consent_method?: string
          created_at?: string
          created_by?: string | null
          id?: string
          indemnity_files?: NonNullable<Json>
          invoice_file_path?: string | null
          invoice_number?: string | null
          invoiced_at?: string | null
          is_archive?: boolean
          notes?: string | null
          order_number: string
          recipients?: NonNullable<Json>
          report_onedrive_item_id?: string | null
          report_onedrive_path?: string | null
          report_onedrive_web_url?: string | null
          report_shared_onedrive_item_id?: string | null
          report_shared_onedrive_path?: string | null
          report_shared_onedrive_web_url?: string | null
          requested_checks?: string[]
          sent_at?: string | null
          sent_to_supplier_at?: string | null
          status?: string
          submission_type: string
          supplier_report_files?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          archive_batch_label?: string | null
          archive_report_files?: NonNullable<Json>
          archive_report_name?: string | null
          archive_report_path?: string | null
          client_id?: string | null
          compliance_flag?: string | null
          compliance_flag_at?: string | null
          compliance_reviewed_at?: string | null
          compliance_reviewed_by?: string | null
          consent_method?: string
          created_at?: string
          created_by?: string | null
          id?: string
          indemnity_files?: NonNullable<Json>
          invoice_file_path?: string | null
          invoice_number?: string | null
          invoiced_at?: string | null
          is_archive?: boolean
          notes?: string | null
          order_number?: string
          recipients?: NonNullable<Json>
          report_onedrive_item_id?: string | null
          report_onedrive_path?: string | null
          report_onedrive_web_url?: string | null
          report_shared_onedrive_item_id?: string | null
          report_shared_onedrive_path?: string | null
          report_shared_onedrive_web_url?: string | null
          requested_checks?: string[]
          sent_at?: string | null
          sent_to_supplier_at?: string | null
          status?: string
          submission_type?: string
          supplier_report_files?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_submissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_risk_supplier_batches: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          period_end: string | null
          period_start: string | null
          source_file_name: string | null
          supplier_invoice_number: string | null
          supplier_invoice_total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          source_file_name?: string | null
          supplier_invoice_number?: string | null
          supplier_invoice_total?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          period_end?: string | null
          period_start?: string | null
          source_file_name?: string | null
          supplier_invoice_number?: string | null
          supplier_invoice_total?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      manual_risk_supplier_lines: {
        Row: {
          batch_id: string
          check_key: string | null
          check_result: string | null
          check_status: string | null
          check_title: string | null
          contact_name: string | null
          cost_centre: string | null
          created_at: string
          dob: string | null
          enquiry_no: string | null
          full_name: string | null
          gender: string | null
          id: string
          id_number: string | null
          internal_order_number: string | null
          match_status: string
          matched_candidate_id: string | null
          matched_submission_id: string | null
          passport: string | null
          supplier_created_at: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          check_key?: string | null
          check_result?: string | null
          check_status?: string | null
          check_title?: string | null
          contact_name?: string | null
          cost_centre?: string | null
          created_at?: string
          dob?: string | null
          enquiry_no?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          id_number?: string | null
          internal_order_number?: string | null
          match_status?: string
          matched_candidate_id?: string | null
          matched_submission_id?: string | null
          passport?: string | null
          supplier_created_at?: string | null
        }
        Update: {
          batch_id?: string
          check_key?: string | null
          check_result?: string | null
          check_status?: string | null
          check_title?: string | null
          contact_name?: string | null
          cost_centre?: string | null
          created_at?: string
          dob?: string | null
          enquiry_no?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          id_number?: string | null
          internal_order_number?: string | null
          match_status?: string
          matched_candidate_id?: string | null
          matched_submission_id?: string | null
          passport?: string | null
          supplier_created_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "manual_risk_supplier_lines_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_supplier_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_supplier_lines_matched_candidate_id_fkey"
            columns: ["matched_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_risk_supplier_lines_matched_submission_id_fkey"
            columns: ["matched_submission_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      online_candidate_consents: {
        Row: {
          cellphone: string
          consent_pdf_path: string
          conviction_details: string | null
          created_at: string
          evidence: NonNullable<Json>
          first_name: string
          gender: string
          id: string
          id_number: string
          identity_path: string
          link_method: string | null
          linked_at: string | null
          linked_by: string | null
          linked_candidate_id: string | null
          linked_intake_candidate_id: string | null
          physical_address: string
          previously_convicted: boolean
          requester_name: string
          requester_type: string
          requesting_person: string | null
          selfie_path: string
          session_id: string
          signature_path: string
          signed_at: string
          status: string
          surname: string
          terms_hash: string
          terms_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cellphone: string
          consent_pdf_path: string
          conviction_details?: string | null
          created_at?: string
          evidence: NonNullable<Json>
          first_name: string
          gender: string
          id: string
          id_number: string
          identity_path: string
          link_method?: string | null
          linked_at?: string | null
          linked_by?: string | null
          linked_candidate_id?: string | null
          linked_intake_candidate_id?: string | null
          physical_address: string
          previously_convicted: boolean
          requester_name: string
          requester_type: string
          requesting_person?: string | null
          selfie_path: string
          session_id: string
          signature_path: string
          signed_at: string
          status?: string
          surname: string
          terms_hash: string
          terms_snapshot: NonNullable<Json>
        }
        Update: {
          cellphone?: string
          consent_pdf_path?: string
          conviction_details?: string | null
          created_at?: string
          evidence?: NonNullable<Json>
          first_name?: string
          gender?: string
          id?: string
          id_number?: string
          identity_path?: string
          link_method?: string | null
          linked_at?: string | null
          linked_by?: string | null
          linked_candidate_id?: string | null
          linked_intake_candidate_id?: string | null
          physical_address?: string
          previously_convicted?: boolean
          requester_name?: string
          requester_type?: string
          requesting_person?: string | null
          selfie_path?: string
          session_id?: string
          signature_path?: string
          signed_at?: string
          status?: string
          surname?: string
          terms_hash?: string
          terms_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "online_candidate_consents_linked_by_fkey"
            columns: ["linked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_candidate_consents_linked_candidate_id_fkey"
            columns: ["linked_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_candidate_consents_linked_intake_candidate_id_fkey"
            columns: ["linked_intake_candidate_id"]
            isOneToOne: false
            referencedRelation: "manual_risk_intake_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      online_consent_reviews: {
        Row: {
          action: string
          consent_id: string
          created_at: string
          id: string
          reason: string
          reviewed_by: string | null
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          action: string
          consent_id: string
          created_at?: string
          id?: string
          reason?: string
          reviewed_by?: string | null
          target_id: string
          target_kind: string
        }
        Update: {
          action?: string
          consent_id?: string
          created_at?: string
          id?: string
          reason?: string
          reviewed_by?: string | null
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "online_consent_reviews_consent_id_fkey"
            columns: ["consent_id"]
            isOneToOne: false
            referencedRelation: "online_candidate_consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_consent_reviews_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      online_consent_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          ip_hash: string
          state: string
          terms: NonNullable<Json>
          token_hash: string
          upload_paths: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_hash: string
          state?: string
          terms: NonNullable<Json>
          token_hash: string
          upload_paths?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          ip_hash?: string
          state?: string
          terms?: NonNullable<Json>
          token_hash?: string
          upload_paths?: NonNullable<Json>
        }
        Relationships: []
      }
      pending_document_uploads: {
        Row: {
          account_id: string
          approved_at: string | null
          approved_by: string | null
          confidence_score: number | null
          created_at: string
          document_type: string
          extracted_data: Json | null
          extracted_store_name: string | null
          file_name: string
          file_url: string
          id: string
          matched_store_id: string | null
          rejection_reason: string | null
          status: string
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          approved_at?: string | null
          approved_by?: string | null
          confidence_score?: number | null
          created_at?: string
          document_type: string
          extracted_data?: Json | null
          extracted_store_name?: string | null
          file_name: string
          file_url: string
          id?: string
          matched_store_id?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          account_id?: string
          approved_at?: string | null
          approved_by?: string | null
          confidence_score?: number | null
          created_at?: string
          document_type?: string
          extracted_data?: Json | null
          extracted_store_name?: string | null
          file_name?: string
          file_url?: string
          id?: string
          matched_store_id?: string | null
          rejection_reason?: string | null
          status?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_document_uploads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_document_uploads_matched_store_id_fkey"
            columns: ["matched_store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_polygraph_uploads: {
        Row: {
          account_id: string | null
          contact_number: string | null
          converted_pdf_url: string | null
          created_at: string
          email: string | null
          examination_date: string | null
          examiner_id: string | null
          extracted_data: Json | null
          first_name: string | null
          id: string
          id_number: string | null
          last_name: string | null
          onedrive_recordings: NonNullable<Json>
          original_file_name: string
          original_file_url: string
          overall_result: string | null
          physical_address: string | null
          position_applying_for: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          risk_analysis: Json | null
          risk_level: string | null
          risk_score: number | null
          status: string
          store_id: string | null
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          contact_number?: string | null
          converted_pdf_url?: string | null
          created_at?: string
          email?: string | null
          examination_date?: string | null
          examiner_id?: string | null
          extracted_data?: Json | null
          first_name?: string | null
          id?: string
          id_number?: string | null
          last_name?: string | null
          onedrive_recordings?: NonNullable<Json>
          original_file_name: string
          original_file_url: string
          overall_result?: string | null
          physical_address?: string | null
          position_applying_for?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_analysis?: Json | null
          risk_level?: string | null
          risk_score?: number | null
          status?: string
          store_id?: string | null
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          account_id?: string | null
          contact_number?: string | null
          converted_pdf_url?: string | null
          created_at?: string
          email?: string | null
          examination_date?: string | null
          examiner_id?: string | null
          extracted_data?: Json | null
          first_name?: string | null
          id?: string
          id_number?: string | null
          last_name?: string | null
          onedrive_recordings?: NonNullable<Json>
          original_file_name?: string
          original_file_url?: string
          overall_result?: string | null
          physical_address?: string | null
          position_applying_for?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          risk_analysis?: Json | null
          risk_level?: string | null
          risk_score?: number | null
          status?: string
          store_id?: string | null
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_polygraph_uploads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_polygraph_uploads_examiner_id_fkey"
            columns: ["examiner_id"]
            isOneToOne: false
            referencedRelation: "examiners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_polygraph_uploads_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_admissions: {
        Row: {
          category: string
          confirmed: boolean
          created_at: string
          details: Json | null
          id: string
          notes: string | null
          report_id: string
          time_window:
            | Database["public"]["Enums"]["admission_time_window"]
            | null
        }
        ComputedFields: never
        Insert: {
          category: string
          confirmed?: boolean
          created_at?: string
          details?: Json | null
          id?: string
          notes?: string | null
          report_id: string
          time_window?:
            | Database["public"]["Enums"]["admission_time_window"]
            | null
        }
        Update: {
          category?: string
          confirmed?: boolean
          created_at?: string
          details?: Json | null
          id?: string
          notes?: string | null
          report_id?: string
          time_window?:
            | Database["public"]["Enums"]["admission_time_window"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_admissions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "polygraph_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_appointment_candidates: {
        Row: {
          application_id: string
          appointment_id: string
          candidate_id_number: string | null
          candidate_name: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          appointment_id: string
          candidate_id_number?: string | null
          candidate_name: string
          created_at?: string
          id?: string
        }
        Update: {
          application_id?: string
          appointment_id?: string
          candidate_id_number?: string | null
          candidate_name?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_appointment_candidates_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "candex_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_appointment_candidates_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "polygraph_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_appointments: {
        Row: {
          account_id: string | null
          assigned_examiner_user_id: string | null
          booking_reference: string | null
          client_id: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          deleted_by_name: string | null
          examiner_id: string | null
          id: string
          notes: string | null
          preferred_area: string | null
          requested_by: string
          scheduled_date: string | null
          scheduled_time: string | null
          status: string
          store_id: string | null
          updated_at: string
          venue_address: string | null
          venue_id: string | null
          venue_type: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          assigned_examiner_user_id?: string | null
          booking_reference?: string | null
          client_id: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          examiner_id?: string | null
          id?: string
          notes?: string | null
          preferred_area?: string | null
          requested_by: string
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          venue_address?: string | null
          venue_id?: string | null
          venue_type?: string
        }
        Update: {
          account_id?: string | null
          assigned_examiner_user_id?: string | null
          booking_reference?: string | null
          client_id?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_by_name?: string | null
          examiner_id?: string | null
          id?: string
          notes?: string | null
          preferred_area?: string | null
          requested_by?: string
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          store_id?: string | null
          updated_at?: string
          venue_address?: string | null
          venue_id?: string | null
          venue_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_appointments_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "candex_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_appointments_examiner_id_fkey"
            columns: ["examiner_id"]
            isOneToOne: false
            referencedRelation: "examiners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_appointments_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_appointments_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "polygraph_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_batches: {
        Row: {
          created_at: string
          created_by: string | null
          examination_date: string
          examiner_id: string | null
          id: string
          invoice_id: string | null
          name: string | null
          notes: string | null
          processed_reports: number
          status: string
          store_id: string | null
          total_reports: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          examination_date?: string
          examiner_id?: string | null
          id?: string
          invoice_id?: string | null
          name?: string | null
          notes?: string | null
          processed_reports?: number
          status?: string
          store_id?: string | null
          total_reports?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          examination_date?: string
          examiner_id?: string | null
          id?: string
          invoice_id?: string | null
          name?: string | null
          notes?: string | null
          processed_reports?: number
          status?: string
          store_id?: string | null
          total_reports?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_batches_examiner_id_fkey"
            columns: ["examiner_id"]
            isOneToOne: false
            referencedRelation: "examiners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_batches_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_batches_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_exam_questions: {
        Row: {
          created_at: string
          finding: Database["public"]["Enums"]["exam_question_finding"] | null
          id: string
          question_number: number
          question_text: string
          report_id: string
          response: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finding?: Database["public"]["Enums"]["exam_question_finding"] | null
          id?: string
          question_number: number
          question_text: string
          report_id: string
          response?: boolean | null
        }
        Update: {
          created_at?: string
          finding?: Database["public"]["Enums"]["exam_question_finding"] | null
          id?: string
          question_number?: number
          question_text?: string
          report_id?: string
          response?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_exam_questions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "polygraph_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_reports: {
        Row: {
          batch_id: string | null
          candidate_photo_url: string | null
          contact_number: string | null
          created_at: string
          education_history: Json | null
          email: string | null
          employment_history: Json | null
          examination_date: string
          examiner_id: string | null
          examiner_notes: string | null
          extracted_disclosure: Json | null
          family_criminal_history: Json | null
          financial_circumstances: Json | null
          first_name: string
          friend_criminal_history: Json | null
          id: string
          id_number: string
          last_name: string
          onedrive_recordings: NonNullable<Json>
          overall_result:
            | Database["public"]["Enums"]["polygraph_overall_result"]
            | null
          permits_licensing: Json | null
          personal_law_encounters: Json | null
          physical_address: string | null
          position_applying_for: string | null
          post_exam_admissions: string | null
          report_pdf_url: string | null
          risk_analysis: Json | null
          risk_level: string | null
          risk_score: number | null
          status: Database["public"]["Enums"]["polygraph_report_status"]
          store_id: string | null
          updated_at: string
          uploaded_by: string | null
          vetting_types: Json | null
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          candidate_photo_url?: string | null
          contact_number?: string | null
          created_at?: string
          education_history?: Json | null
          email?: string | null
          employment_history?: Json | null
          examination_date: string
          examiner_id?: string | null
          examiner_notes?: string | null
          extracted_disclosure?: Json | null
          family_criminal_history?: Json | null
          financial_circumstances?: Json | null
          first_name: string
          friend_criminal_history?: Json | null
          id?: string
          id_number: string
          last_name: string
          onedrive_recordings?: NonNullable<Json>
          overall_result?:
            | Database["public"]["Enums"]["polygraph_overall_result"]
            | null
          permits_licensing?: Json | null
          personal_law_encounters?: Json | null
          physical_address?: string | null
          position_applying_for?: string | null
          post_exam_admissions?: string | null
          report_pdf_url?: string | null
          risk_analysis?: Json | null
          risk_level?: string | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["polygraph_report_status"]
          store_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
          vetting_types?: Json | null
        }
        Update: {
          batch_id?: string | null
          candidate_photo_url?: string | null
          contact_number?: string | null
          created_at?: string
          education_history?: Json | null
          email?: string | null
          employment_history?: Json | null
          examination_date?: string
          examiner_id?: string | null
          examiner_notes?: string | null
          extracted_disclosure?: Json | null
          family_criminal_history?: Json | null
          financial_circumstances?: Json | null
          first_name?: string
          friend_criminal_history?: Json | null
          id?: string
          id_number?: string
          last_name?: string
          onedrive_recordings?: NonNullable<Json>
          overall_result?:
            | Database["public"]["Enums"]["polygraph_overall_result"]
            | null
          permits_licensing?: Json | null
          personal_law_encounters?: Json | null
          physical_address?: string | null
          position_applying_for?: string | null
          post_exam_admissions?: string | null
          report_pdf_url?: string | null
          risk_analysis?: Json | null
          risk_level?: string | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["polygraph_report_status"]
          store_id?: string | null
          updated_at?: string
          uploaded_by?: string | null
          vetting_types?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_reports_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "polygraph_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_reports_examiner_id_fkey"
            columns: ["examiner_id"]
            isOneToOne: false
            referencedRelation: "examiners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polygraph_reports_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_suitability: {
        Row: {
          alcohol_details: string | null
          breathing_trouble: boolean | null
          created_at: string
          diabetic: boolean | null
          drug_use_details: string | null
          enough_sleep: boolean | null
          health_status: string | null
          heart_conditions: boolean | null
          hospitalized_details: string | null
          hospitalized_recently: boolean | null
          id: string
          medication_details: string | null
          medication_taken: boolean | null
          pregnant: boolean | null
          psychological_disorders: boolean | null
          recent_alcohol_use: boolean | null
          recent_drug_use: boolean | null
          report_id: string
          smoker: boolean | null
          smoking_details: string | null
          suitability_comment: string | null
          suitable_for_exam: boolean | null
        }
        ComputedFields: never
        Insert: {
          alcohol_details?: string | null
          breathing_trouble?: boolean | null
          created_at?: string
          diabetic?: boolean | null
          drug_use_details?: string | null
          enough_sleep?: boolean | null
          health_status?: string | null
          heart_conditions?: boolean | null
          hospitalized_details?: string | null
          hospitalized_recently?: boolean | null
          id?: string
          medication_details?: string | null
          medication_taken?: boolean | null
          pregnant?: boolean | null
          psychological_disorders?: boolean | null
          recent_alcohol_use?: boolean | null
          recent_drug_use?: boolean | null
          report_id: string
          smoker?: boolean | null
          smoking_details?: string | null
          suitability_comment?: string | null
          suitable_for_exam?: boolean | null
        }
        Update: {
          alcohol_details?: string | null
          breathing_trouble?: boolean | null
          created_at?: string
          diabetic?: boolean | null
          drug_use_details?: string | null
          enough_sleep?: boolean | null
          health_status?: string | null
          heart_conditions?: boolean | null
          hospitalized_details?: string | null
          hospitalized_recently?: boolean | null
          id?: string
          medication_details?: string | null
          medication_taken?: boolean | null
          pregnant?: boolean | null
          psychological_disorders?: boolean | null
          recent_alcohol_use?: boolean | null
          recent_drug_use?: boolean | null
          report_id?: string
          smoker?: boolean | null
          smoking_details?: string | null
          suitability_comment?: string | null
          suitable_for_exam?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "polygraph_suitability_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "polygraph_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      polygraph_venues: {
        Row: {
          address: string
          city: string | null
          created_at: string
          gps_latitude: number | null
          gps_longitude: number | null
          id: string
          is_active: boolean
          province: string | null
          updated_at: string
          venue_name: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city?: string | null
          created_at?: string
          gps_latitude?: number | null
          gps_longitude?: number | null
          id?: string
          is_active?: boolean
          province?: string | null
          updated_at?: string
          venue_name: string
        }
        Update: {
          address?: string
          city?: string | null
          created_at?: string
          gps_latitude?: number | null
          gps_longitude?: number | null
          id?: string
          is_active?: boolean
          province?: string | null
          updated_at?: string
          venue_name?: string
        }
        Relationships: []
      }
      popia_indemnity_settings: {
        Row: {
          id: string
          indemnity_audio_url: string | null
          indemnity_text: string
          popia_audio_url: string | null
          popia_text: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          indemnity_audio_url?: string | null
          indemnity_text: string
          popia_audio_url?: string | null
          popia_text: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          indemnity_audio_url?: string | null
          indemnity_text?: string
          popia_audio_url?: string | null
          popia_text?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      portal_card_order: {
        Row: {
          card_key: string
          id: string
          sort_order: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          card_key: string
          id?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          card_key?: string
          id?: string
          sort_order?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      renewal_requests: {
        Row: {
          created_at: string
          employee_id: string
          id: string
          processed_at: string | null
          processed_by: string | null
          requested_at: string
          requested_via: string
          status: Database["public"]["Enums"]["renewal_request_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          requested_at?: string
          requested_via?: string
          status?: Database["public"]["Enums"]["renewal_request_status"]
        }
        Update: {
          created_at?: string
          employee_id?: string
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          requested_at?: string
          requested_via?: string
          status?: Database["public"]["Enums"]["renewal_request_status"]
        }
        Relationships: []
      }
      report_access_log: {
        Row: {
          access_type: string
          created_at: string
          id: string
          report_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_type: string
          created_at?: string
          id?: string
          report_id: string
          user_id: string
        }
        Update: {
          access_type?: string
          created_at?: string
          id?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_access_log_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "polygraph_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      request_replies: {
        Row: {
          created_at: string
          id: string
          message: string
          request_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          request_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          request_id?: string
          user_id?: string
        }
        Relationships: []
      }
      stores: {
        Row: {
          account_id: string | null
          center_mall_name: string | null
          contact_number: string | null
          created_at: string
          id: string
          postal_code: string | null
          province: string | null
          shop_number: string | null
          store_code: string
          store_name: string
          street_name: string | null
          street_number: string | null
          town: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          center_mall_name?: string | null
          contact_number?: string | null
          created_at?: string
          id?: string
          postal_code?: string | null
          province?: string | null
          shop_number?: string | null
          store_code: string
          store_name: string
          street_name?: string | null
          street_number?: string | null
          town?: string | null
        }
        Update: {
          account_id?: string | null
          center_mall_name?: string | null
          contact_number?: string | null
          created_at?: string
          id?: string
          postal_code?: string | null
          province?: string | null
          shop_number?: string | null
          store_code?: string
          store_name?: string
          street_name?: string | null
          street_number?: string | null
          town?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stores_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_history: {
        Row: {
          archived_at: string
          employee_id: string
          id: string
          submission_data: NonNullable<Json>
          submission_date: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          employee_id: string
          id?: string
          submission_data: NonNullable<Json>
          submission_date: string
        }
        Update: {
          archived_at?: string
          employee_id?: string
          id?: string
          submission_data?: NonNullable<Json>
          submission_date?: string
        }
        Relationships: []
      }
      user_badge_state: {
        Row: {
          badge_key: string
          last_seen_at: string
          seen_ids: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_key: string
          last_seen_at?: string
          seen_ids?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          badge_key?: string
          last_seen_at?: string
          seen_ids?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_permissions: {
        Row: {
          created_at: string
          granted: boolean
          granted_at: string | null
          granted_by: string | null
          id: string
          permission_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted?: boolean
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          permission_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted?: boolean
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          permission_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _can_inspect_user: { Args: { _user_id: string }; Returns: boolean }
      assign_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      attach_online_consent: {
        Args: {
          _consent_id: string
          _kind: string
          _method: string
          _reason?: string
          _target: string
        }
        Returns: undefined
      }
      check_user_access: {
        Args: { _permission_key: string; _user_id: string }
        Returns: boolean
      }
      cleanup_old_audit_trail: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      client_compliance_access_allowed: {
        Args: { _user_id: string }
        Returns: boolean
      }
      consent_edit_distance: {
        Args: { _a: string; _b: string }
        Returns: number
      }
      consent_match_kind: {
        Args: {
          _first1: string
          _first2: string
          _id1: string
          _id2: string
          _last1: string
          _last2: string
        }
        Returns: string
      }
      consent_normalize: { Args: { _value: string }; Returns: string }
      constant_time_compare: {
        Args: { a: string; b: string }
        Returns: boolean
      }
      create_manual_risk_account: {
        Args: {
          _address?: string
          _cc_emails?: string
          _client_name: string
          _contact_person?: string
          _email?: string
          _phone?: string
        }
        Returns: string
      }
      get_candex_invitation_by_token: {
        Args: { _token: string }
        Returns: Json
      }
      get_candex_template_structure: {
        Args: { _template_id: string; _token: string }
        Returns: Json
      }
      get_candex_template_videos_by_token: {
        Args: { _token: string }
        Returns: Json
      }
      get_master_admin_email: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_user_roles: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      has_account_access: {
        Args: { _account_id: string; _user_id: string }
        Returns: boolean
      }
      has_permission: {
        Args: { _permission_key: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_store_access: {
        Args: { _store_id: string; _user_id: string }
        Returns: boolean
      }
      is_active_candex_invitation_token: {
        Args: { _token: string }
        Returns: boolean
      }
      is_master_admin: { Args: { _user_id: string }; Returns: boolean }
      list_active_examiner_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
        }[]
      }
      mark_candex_invitation_opened: {
        Args: { _token: string }
        Returns: boolean
      }
      online_consent_targets: {
        Args: { _consent_id: string }
        Returns: {
          first_name: string
          id_number: string
          match_kind: string
          order_number: string
          parent_id: string
          surname: string
          target_id: string
          target_kind: string
        }[]
      }
      refresh_online_consent_matches: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      remove_user_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      review_online_consent: {
        Args: {
          _action: string
          _consent_id: string
          _reason: string
          _target_id: string
          _target_kind: string
        }
        Returns: undefined
      }
      start_online_consent_session: {
        Args: { _ip_hash: string; _terms: Json; _token_hash: string }
        Returns: string
      }
      submit_candex_application: {
        Args: {
          _answers: Json
          _candidate_email: string
          _candidate_id_number: string
          _candidate_name: string
          _candidate_phone: string
          _token: string
        }
        Returns: string
      }
    }
    Enums: {
      admission_time_window:
        | "within_2_years"
        | "2_5_years"
        | "5_plus_years"
        | "never"
      app_role:
        | "admin"
        | "employee"
        | "master_admin"
        | "examiner"
        | "client_facing"
      designation_type:
        | "team_leader"
        | "fdo"
        | "manager"
        | "assistant_manager"
        | "buyer"
        | "sales_person"
        | "cashier"
      exam_question_finding: "SR" | "NSR" | "INC" | "PNC"
      polygraph_candidate_status: "pending_review" | "approved" | "rejected"
      polygraph_overall_result: "passed" | "failed" | "inconclusive"
      polygraph_report_status: "draft" | "completed" | "approved"
      renewal_request_status: "pending" | "sent" | "cancelled"
      request_status: "pending" | "in_progress" | "replied" | "closed"
      request_type:
        | "data_management"
        | "polygraph_vetting"
        | "reports_accounts"
        | "general"
      risk_assessment_result: "clear" | "flagged" | "pending"
      submission_status: "pending" | "verified" | "flagged" | "approved"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      admission_time_window: [
        "within_2_years",
        "2_5_years",
        "5_plus_years",
        "never",
      ],
      app_role: [
        "admin",
        "employee",
        "master_admin",
        "examiner",
        "client_facing",
      ],
      designation_type: [
        "team_leader",
        "fdo",
        "manager",
        "assistant_manager",
        "buyer",
        "sales_person",
        "cashier",
      ],
      exam_question_finding: ["SR", "NSR", "INC", "PNC"],
      polygraph_candidate_status: ["pending_review", "approved", "rejected"],
      polygraph_overall_result: ["passed", "failed", "inconclusive"],
      polygraph_report_status: ["draft", "completed", "approved"],
      renewal_request_status: ["pending", "sent", "cancelled"],
      request_status: ["pending", "in_progress", "replied", "closed"],
      request_type: [
        "data_management",
        "polygraph_vetting",
        "reports_accounts",
        "general",
      ],
      risk_assessment_result: ["clear", "flagged", "pending"],
      submission_status: ["pending", "verified", "flagged", "approved"],
    },
  },
} as const
