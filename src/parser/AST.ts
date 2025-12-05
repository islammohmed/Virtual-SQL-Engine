import { BadRequestException } from '@nestjs/common';


const ALLOWED_TYPES = [
  "int", "integer", "serial",
  "bigint", "smallint",
  "varchar", "char", "text",
  "boolean", "bool",
  "timestamp", "date", "datetime",
  "float", "double", "real",
];

interface SelectAST {
  type: 'SELECT';
  columns: string[];
  table: string;
  where?: { column: string; operator: string; value: any };
  limit?: number;
  offset?: number;
}

interface InsertAST {
  type: 'INSERT';
  table: string;
  data: Record<string, any>;
}

interface UpdateAST {
  type: 'UPDATE';
  table: string;
  data: Record<string, any>;
  where?: { column: string; operator: string; value: any };
}

interface DeleteAST {
  type: 'DELETE';
  table: string;
  where?: { column: string; operator: string; value: any };
}

interface CreateTableAST {
  type: 'CREATE_TABLE';
  table: string;
  columns: Record<string, { type: string; primary?: boolean; unique?: boolean }>;
}

interface AlterTableAST {
  type: 'ALTER_TABLE';
  table: string;
  newName: string;
}

interface DropTableAST {
  type: 'DROP_TABLE';
  table: string;
}

type AST = SelectAST | InsertAST | UpdateAST | DeleteAST | CreateTableAST | AlterTableAST | DropTableAST;


export class Parser {
  private sql: string = '';
  private pos: number = 0;

  parse(sql: string): AST {
    this.sql = sql.trim();
    this.pos = 0;

    const keyword = this.peekWord().toUpperCase();

    switch (keyword) {
      case 'SELECT': return this.parseSelect();
      case 'INSERT': return this.parseInsert();
      case 'UPDATE': return this.parseUpdate();
      case 'DELETE': return this.parseDelete();
      case 'CREATE': return this.parseCreate();
      case 'ALTER': return this.parseAlter();
      case 'DROP': return this.parseDrop();
      default:
        throw new BadRequestException(`Unsupported SQL: ${keyword}`);
    }
  }

  //Helpers Functions
  private skipWhitespace() {
    while (this.pos < this.sql.length && /\s/.test(this.sql[this.pos])) {
      this.pos++;
    }
  }

  private peekWord(): string {
    this.skipWhitespace();
    const start = this.pos;
    while (this.pos < this.sql.length && /[a-zA-Z_]/.test(this.sql[this.pos])) {
      this.pos++;
    }
    const word = this.sql.substring(start, this.pos);
    this.pos = start; // reset position
    return word;
  }

  private readWord(): string {
    this.skipWhitespace();
    const start = this.pos;
    while (this.pos < this.sql.length && /[a-zA-Z_]/.test(this.sql[this.pos])) {
      this.pos++;
    }
    return this.sql.substring(start, this.pos);
  }

  private readIdentifier(): string {
    this.skipWhitespace();
    const start = this.pos;
    while (this.pos < this.sql.length && /[a-zA-Z0-9_]/.test(this.sql[this.pos])) {
      this.pos++;
    }
    const identifier = this.sql.substring(start, this.pos);
    if (!identifier) throw new BadRequestException('Expected identifier');
    return identifier;
  }

  private readString(): string {
    this.skipWhitespace();
    const quote = this.sql[this.pos];
    if (quote !== '"' && quote !== "'") {
      throw new BadRequestException('Expected string');
    }

    this.pos++; // skip opening quote
    const start = this.pos;

    while (this.pos < this.sql.length && this.sql[this.pos] !== quote) {
      this.pos++;
    }

    const str = this.sql.substring(start, this.pos);
    this.pos++; // skip closing quote
    return str;
  }

  private readValue(): any {
    this.skipWhitespace();
    const char = this.sql[this.pos];

    // String
    if (char === '"' || char === "'") {
      return this.readString();
    }

    // Number
    if (/\d/.test(char) || char === '-') {
      const start = this.pos;
      if (char === '-') this.pos++;
      while (this.pos < this.sql.length && /[\d.]/.test(this.sql[this.pos])) {
        this.pos++;
      }
      const numStr = this.sql.substring(start, this.pos);
      return numStr.includes('.') ? parseFloat(numStr) : parseInt(numStr);
    }

    // Boolean or NULL
    const word = this.readWord().toUpperCase();
    if (word === 'TRUE') return true;
    if (word === 'FALSE') return false;
    if (word === 'NULL') return null;

    throw new BadRequestException(`Unexpected value: ${word}`);
  }

  private expect(str: string) {
    const word = this.readWord();
    if (word.toUpperCase() !== str.toUpperCase()) {
      throw new BadRequestException(`Expected '${str}' but got '${word}'`);
    }
  }

  private expectChar(char: string) {
    this.skipWhitespace();
    if (this.sql[this.pos] !== char) {
      throw new BadRequestException(`Expected '${char}' but got '${this.sql[this.pos]}'`);
    }
    this.pos++;
  }

  private readOperator(): string {
    this.skipWhitespace();
    const start = this.pos;
    
    while (this.pos < this.sql.length && '=<>!'.includes(this.sql[this.pos])) {
      this.pos++;
    }

    const op = this.sql.substring(start, this.pos);
    if (!op) throw new BadRequestException('Expected operator');
    
    return op;
  }

  // Main Functions

  // DML Parsers
  private parseSelect(): SelectAST {
    this.expect('SELECT');
    
    const columns: string[] = [];

    this.skipWhitespace();
    
    if (this.sql[this.pos] === '*') {
      columns.push('*');
      this.pos++;
    } else {

      while (true) {
        columns.push(this.readIdentifier());
        this.skipWhitespace();
        
        if (this.sql[this.pos] === ',') {
          this.pos++;
        } else {
          break;
        }
      }
    }
    
    this.expect('FROM');
    
    const table = this.readIdentifier();
    
    let where: any = undefined;
    if (this.peekWord().toUpperCase() === 'WHERE') {
      this.expect('WHERE');
      where = this.parseWhere();
    }

    let limit: number | undefined;
    if (this.peekWord().toUpperCase() === 'LIMIT') {
      this.expect('LIMIT');
      limit = this.readValue();
    }

    let offset: number | undefined;
    if (this.peekWord().toUpperCase() === 'OFFSET') {
      this.expect('OFFSET');
      offset = this.readValue();
    }

    return { type: 'SELECT', columns, table, where, limit, offset };
  }

  private parseInsert(): InsertAST {
    this.expect('INSERT');
    this.expect('INTO');
    
    const table = this.readIdentifier();
    
    this.expectChar('(');
    const columns: string[] = [];
    
    while (true) {
      columns.push(this.readIdentifier());
      this.skipWhitespace();
      
      if (this.sql[this.pos] === ')') {
        this.pos++;
        break;
      }
      
      this.expectChar(',');
    }

    this.expect('VALUES');
    this.expectChar('(');
    
    const values: any[] = [];
    while (true) {
      values.push(this.readValue());
      this.skipWhitespace();
      
      if (this.sql[this.pos] === ')') {
        this.pos++;
        break;
      }
      
      this.expectChar(',');
    }

    if (columns.length !== values.length) {
      throw new BadRequestException('Column count does not match value count');
    }

    const data: Record<string, any> = {};
    columns.forEach((col, i) => {
      data[col] = values[i];
    });

    return { type: 'INSERT', table, data };
  }

  private parseUpdate(): UpdateAST {
    this.expect('UPDATE');
    
    const table = this.readIdentifier();
    
    this.expect('SET');
    
    const data: Record<string, any> = {};
    
    while (true) {
      const column = this.readIdentifier();
      this.expectChar('=');
      const value = this.readValue();
      
      data[column] = value;
      
      this.skipWhitespace();
      
      if (this.sql[this.pos] === ',') {
        this.pos++;
      } else {
        break;
      }
    }

    let where: any = undefined;
    if (this.peekWord().toUpperCase() === 'WHERE') {
      this.expect('WHERE');
      where = this.parseWhere();
    }

    return { type: 'UPDATE', table, data, where };
  }

  private parseDelete(): DeleteAST {
    this.expect('DELETE');
    this.expect('FROM');
    
    const table = this.readIdentifier();

    let where: any = undefined;
    if (this.peekWord().toUpperCase() === 'WHERE') {
      this.expect('WHERE');
      where = this.parseWhere();
    }

    return { type: 'DELETE', table, where };
  }
  // DDL Parsers
  private parseCreate(): CreateTableAST {
    this.expect('CREATE');
    this.expect('TABLE');

    const table = this.readIdentifier();
    this.expectChar('(');

    const columns: Record<string, any> = {};

    while (true) {
      const columnName = this.readIdentifier();
      let columnType = this.readWord().toLowerCase();
      if (!ALLOWED_TYPES.includes(columnType)) {
        const match = ALLOWED_TYPES.find(t => columnType.startsWith(t));
        if (!match) {
          throw new BadRequestException(`Unknown or invalid SQL type: ${columnType}`);
        }
      }
      if (this.sql[this.pos] === '(') {
        this.pos++; // skip '('
        let params = "";

        while (this.pos < this.sql.length && this.sql[this.pos] !== ')') {
          params += this.sql[this.pos];
          this.pos++;
        }

        if (this.sql[this.pos] !== ')')
          throw new BadRequestException("Expected ')' in type parameters");

        this.pos++; // skip ')'
        columnType += `(${params})`;
      }

      const colDef: any = { type: columnType };

      // PARSE CONSTRAINTS
      while (true) {
        this.skipWhitespace();
        const word = this.peekWord().toUpperCase();

        if (word === "PRIMARY") {
          this.expect("PRIMARY");
          this.expect("KEY");
          colDef.primary = true;
        }
        else if (word === "UNIQUE") {
          this.expect("UNIQUE");
          colDef.unique = true;
        }
        else {
          break;
        }
      }

      columns[columnName] = colDef;

      this.skipWhitespace();

      if (this.sql[this.pos] === ')') {
        this.pos++;
        break;
      }

      this.expectChar(',');
    }

    return { type: "CREATE_TABLE", table, columns };
  }

  private parseDrop(): DropTableAST {
    this.expect('DROP');
    this.expect('TABLE');
    const table = this.readIdentifier();

    return { type: 'DROP_TABLE', table };
  }
  private parseAlter(): AlterTableAST {
    this.expect('ALTER');
    this.expect('TABLE');
    
    const table = this.readIdentifier();
    
    this.expect('RENAME');
    this.expect('TO');
    
    const newName = this.readIdentifier();

    return { type: 'ALTER_TABLE', table, newName };
  }
  // Handle Where 
  private parseWhere(): { column: string; operator: string; value: any } {
    const column = this.readIdentifier();
    const operator = this.readOperator();
    const value = this.readValue();

    return { column, operator, value };
  }
}

export function buildPredicate(where?: { column: string; operator: string; value: any }) {
  if (!where) return () => true;

  const { column, operator, value } = where;

  return (row: any) => {
    const cell = row[column];

    switch (operator) {
      case '=': return cell === value;
      case '!=':
      case '<>': return cell !== value;
      case '>': return cell > value;
      case '<': return cell < value;
      case '>=': return cell >= value;
      case '<=': return cell <= value;
      default: return false;
    }
  };
}

// Export types
export type { AST, SelectAST, InsertAST, UpdateAST, DeleteAST, CreateTableAST, AlterTableAST, DropTableAST };