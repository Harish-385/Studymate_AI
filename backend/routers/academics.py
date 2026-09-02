from fastapi import APIRouter, HTTPException, Query
from database import supabase
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/academics", tags=["Academics"])

class DepartmentSchema(BaseModel):
    code: str
    name: str

class YearSchema(BaseModel):
    department_id: int
    year_label: str

class SemesterSchema(BaseModel):
    year_id: int
    number: int

class SubjectSchema(BaseModel):
    semester_id: int
    name: str

class UnitSchema(BaseModel):
    subject_id: int
    number: int
    title: str

# DEPARTMENTS
@router.get("/departments/")
def get_departments():
    res = supabase.table("departments").select("*").execute()
    return res.data

@router.post("/departments/")
def create_department(dept: DepartmentSchema):
    res = supabase.table("departments").insert(dept.dict()).execute()
    return res.data[0] if res.data else {}

# YEARS
@router.get("/years/")
def get_years(department: Optional[int] = Query(None)):
    query = supabase.table("years").select("*")
    if department:
        query = query.eq("department_id", department)
    res = query.execute()
    return res.data

@router.post("/years/")
def create_year(yr: YearSchema):
    res = supabase.table("years").insert(yr.dict()).execute()
    return res.data[0] if res.data else {}

# SEMESTERS
@router.get("/semesters/")
def get_semesters(academic_year: Optional[int] = Query(None)):
    query = supabase.table("semesters").select("*")
    if academic_year:
        query = query.eq("year_id", academic_year)
    res = query.execute()
    return res.data

@router.post("/semesters/")
def create_semester(sem: SemesterSchema):
    res = supabase.table("semesters").insert(sem.dict()).execute()
    return res.data[0] if res.data else {}

# SUBJECTS
@router.get("/subjects/")
def get_subjects(semester: Optional[int] = Query(None)):
    query = supabase.table("subjects").select("*")
    if semester:
        query = query.eq("semester_id", semester)
    res = query.execute()
    return res.data

@router.post("/subjects/")
def create_subject(subj: SubjectSchema):
    res = supabase.table("subjects").insert(subj.dict()).execute()
    return res.data[0] if res.data else {}

# UNITS
@router.get("/units/")
def get_units(subject: Optional[int] = Query(None)):
    query = supabase.table("units").select("*")
    if subject:
        query = query.eq("subject_id", subject)
    res = query.execute()
    return res.data

@router.get("/units/{id}/")
def get_unit(id: int):
    res = supabase.table("units").select("*").eq("id", id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Unit not found")
    return res.data[0]

@router.post("/units/")
def create_unit(unit: UnitSchema):
    res = supabase.table("units").insert(unit.dict()).execute()
    return res.data[0] if res.data else {}

@router.delete("/units/{id}/")
def delete_unit(id: int):
    res = supabase.table("units").delete().eq("id", id).execute()
    return {"message": f"Unit {id} deleted successfully"}
